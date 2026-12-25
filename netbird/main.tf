# NetBird account as code: the network to the Servers VLAN + pod network with the servers as
# routing peers, the Mgmt network (switch/router admin), the access policies and the DNS
# nameserver group for your domain.
# Values come from vars.yml through playbooks/netbird.yml (make netbird); don't run tofu by hand.
# Only these objects are managed: peers, your own groups and anything made in the dashboard stay.

terraform {
  required_version = ">= 1.10"
  required_providers {
    netbird = {
      source  = "netbirdio/netbird"
      version = "~> 0.0.11"
    }
  }
  # State in the etcd-backup bucket. Bucket, region, endpoint and keys come from the playbook.
  backend "s3" {
    key                         = "netbird/terraform.tfstate"
    use_lockfile                = true
    use_path_style              = true
    skip_credentials_validation = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    skip_metadata_api_check     = true
    skip_s3_checksum            = true
  }
}

provider "netbird" {} # token and URL from NB_PAT / NB_MANAGEMENT_URL

variable "network" { type = string }
variable "lab_group" { type = string }
variable "managers_group" { type = string }
variable "servers_group" { type = string } # auto-assigned by the setup key
variable "admin_ports" { type = list(number) }
variable "servers_net" { type = string }
variable "pod_cidr" { type = string }
variable "routing_peers" { type = list(string) } # metric 100, 200, ... in this order
variable "mgmt_net" { type = string }
variable "mgmt_peers" { type = list(string) } # netbird_mgmt_peers: same order as keepalived
variable "tcp_ports" { type = list(number) }
variable "domain" { type = string }
variable "dns_ip" { type = string }

data "netbird_group" "managers" {
  name = var.managers_group
}

data "netbird_group" "servers" {
  name = var.servers_group
}

resource "netbird_group" "lab" {
  name = var.lab_group
}

resource "netbird_network" "servers" {
  name        = var.network
  description = "Servers VLAN and the cluster's pod network, through the nodes"
}

resource "netbird_network_resource" "servers_vlan" {
  network_id  = netbird_network.servers.id
  name        = "servers-vlan"
  description = "Nodes, Traefik, AdGuard"
  address     = var.servers_net
  groups      = [netbird_group.lab.id]
  enabled     = true
}

# Traffic to a LoadBalancer IP is redirected to a pod IP on the routing peer; NetBird's forward
# rule drops it unless the pod network is a resource too.
resource "netbird_network_resource" "pod_network" {
  network_id  = netbird_network.servers.id
  name        = "pod-network"
  description = "Pods behind the LoadBalancer IPs"
  address     = var.pod_cidr
  groups      = [netbird_group.lab.id]
  enabled     = true
}

# A server that hasn't joined NetBird yet is skipped until it has.
data "netbird_peers" "server" {
  for_each = toset(var.routing_peers)
  name     = each.key
}

resource "netbird_network_router" "server" {
  for_each   = { for i, p in var.routing_peers : p => i if length(data.netbird_peers.server[p].ids) > 0 }
  network_id = netbird_network.servers.id
  peer       = data.netbird_peers.server[each.key].ids[0]
  metric     = 100 * (each.value + 1) # the lowest connected one carries the traffic
  masquerade = true
  enabled    = true
}

# Switch and router admin (Mgmt VLAN). Masquerade off: the router only lets NetBird's own range
# (100.64.0.0/10) into Mgmt, and routes replies to the keepalived IP (netbird_mgmt_vip) on the
# first healthy node, which is also the lowest metric here.
resource "netbird_group" "mgmt" {
  name = "${var.lab_group}-mgmt"
}

resource "netbird_network" "mgmt" {
  name        = "Mgmt"
  description = "Switch and router admin, not masqueraded"
}

resource "netbird_network_resource" "mgmt_vlan" {
  network_id  = netbird_network.mgmt.id
  name        = "mgmt-vlan"
  description = "Switch UI, LuCI and router SSH"
  address     = var.mgmt_net
  groups      = [netbird_group.mgmt.id]
  enabled     = true
}

data "netbird_peers" "mgmt" {
  for_each = toset(var.mgmt_peers)
  name     = each.key
}

resource "netbird_network_router" "mgmt" {
  for_each   = { for i, p in var.mgmt_peers : p => i if length(data.netbird_peers.mgmt[p].ids) > 0 }
  network_id = netbird_network.mgmt.id
  peer       = data.netbird_peers.mgmt[each.key].ids[0]
  metric     = each.value + 1
  masquerade = false
  enabled    = true
}

resource "netbird_policy" "managers_mgmt" {
  name        = "${var.managers_group} -> mgmt"
  description = "Switch and router admin (the router's firewall allows the same ports)"
  enabled     = true
  rule {
    name          = "${var.managers_group} -> mgmt"
    action        = "accept"
    bidirectional = false
    enabled       = true
    protocol      = "tcp"
    ports         = ["22", "80", "443"]
    sources       = [data.netbird_group.managers.id]
    destinations  = [netbird_group.mgmt.id]
  }
}

# The nodes by their NetBird name (ssh firenze): peer to peer, from anywhere, no routing peer.
resource "netbird_policy" "managers_servers" {
  name    = "${var.managers_group} -> ${var.servers_group}"
  enabled = true
  rule {
    name          = "${var.managers_group} -> ${var.servers_group}"
    description   = "Allows ssh and access to the server's web management"
    action        = "accept"
    bidirectional = false
    enabled       = true
    protocol      = "tcp"
    ports         = [for p in var.admin_ports : tostring(p)]
    sources       = [data.netbird_group.managers.id]
    destinations  = [data.netbird_group.servers.id]
  }
}

resource "netbird_policy" "managers_ping" {
  name    = "Manager Ping"
  enabled = true
  rule {
    name          = "Manager Ping"
    description   = "Allows management to ping"
    action        = "accept"
    bidirectional = false
    enabled       = true
    protocol      = "icmp"
    sources       = [data.netbird_group.managers.id]
    destinations  = [data.netbird_group.servers.id]
  }
}

resource "netbird_policy" "managers_tcp" {
  name        = "${var.managers_group} -> lab (TCP)"
  description = "SSH, web apps (Traefik pod ports too), Kubernetes API, DNS over TCP"
  enabled     = true
  rule {
    name          = "${var.managers_group} -> lab (TCP)"
    action        = "accept"
    bidirectional = false
    enabled       = true
    protocol      = "tcp"
    ports         = [for p in var.tcp_ports : tostring(p)]
    sources       = [data.netbird_group.managers.id]
    destinations  = [netbird_group.lab.id]
  }
}

resource "netbird_policy" "managers_dns" {
  name        = "${var.managers_group} -> lab (DNS)"
  description = "AdGuard"
  enabled     = true
  rule {
    name          = "${var.managers_group} -> lab (DNS)"
    action        = "accept"
    bidirectional = false
    enabled       = true
    protocol      = "udp"
    ports         = ["53"]
    sources       = [data.netbird_group.managers.id]
    destinations  = [netbird_group.lab.id]
  }
}

resource "netbird_nameserver_group" "domain" {
  name                   = "${var.domain} via AdGuard"
  description            = "Lab names resolve remotely like on the LAN"
  nameservers            = [{ ip = var.dns_ip, ns_type = "udp", port = 53 }]
  domains                = [var.domain]
  groups                 = [data.netbird_group.managers.id]
  primary                = false
  search_domains_enabled = false
  enabled                = true
}

# NetBird stays out of the nodes' DNS. Otherwise it rewrites their resolv.conf with its resolver
# and the peer domain as search domain; pods inherit it with ndots:5, so api.cloudflare.com is
# tried as api.cloudflare.com.<peer domain> first, which a wildcard rewrite sends to Traefik.
# The nodes reach each other by LAN IP and keep the router's DNS.
resource "netbird_dns_settings" "this" {
  disabled_management_groups = [data.netbird_group.servers.id]
}
