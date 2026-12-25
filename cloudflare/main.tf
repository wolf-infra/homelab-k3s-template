# Cloudflare Tunnel as code: the tunnel, its ingress rules and a proxied CNAME for each host in
# public_hosts. That list is the only switch: a host not in it gets no DNS and a 404 from the tunnel.
# Values come from vars.yml through playbooks/cloudflare.yml (make cloudflare); don't run tofu by hand.

terraform {
  required_version = ">= 1.10"
  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.0"
    }
  }
  # State in the etcd-backup bucket. Bucket, region, endpoint and keys come from the playbook.
  backend "s3" {
    key                         = "cloudflare/terraform.tfstate"
    use_lockfile                = true
    use_path_style              = true
    skip_credentials_validation = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    skip_metadata_api_check     = true
    skip_s3_checksum            = true
  }
}

provider "cloudflare" {} # token from CLOUDFLARE_API_TOKEN

variable "account_id" { type = string }
variable "tunnel_name" { type = string }
variable "domain" { type = string }
variable "public_hosts" { type = list(string) } # names under domain, e.g. ["status"]
variable "origin" { type = string }             # Traefik, as cloudflared reaches it in the cluster

resource "cloudflare_zero_trust_tunnel_cloudflared" "lab" {
  account_id = var.account_id
  name       = var.tunnel_name
  config_src = "cloudflare" # ingress rules below, not a local config file
}

resource "cloudflare_zero_trust_tunnel_cloudflared_config" "lab" {
  account_id = var.account_id
  tunnel_id  = cloudflare_zero_trust_tunnel_cloudflared.lab.id
  config = {
    # HTTPS to Traefik with SNI = the requested host, so Traefik serves that host's
    # Let's Encrypt certificate and cloudflared verifies it like a browser would.
    ingress = concat(
      [for h in var.public_hosts : {
        hostname       = "${h}.${var.domain}"
        service        = var.origin
        origin_request = { match_sn_ito_host = true }
      }],
      [{ service = "http_status:404" }],
    )
  }
}

data "cloudflare_zone" "domain" {
  filter = { name = var.domain }
}

resource "cloudflare_dns_record" "public" {
  for_each = toset(var.public_hosts)
  zone_id  = data.cloudflare_zone.domain.zone_id
  name     = "${each.value}.${var.domain}"
  type     = "CNAME"
  content  = "${cloudflare_zero_trust_tunnel_cloudflared.lab.id}.cfargotunnel.com"
  proxied  = true
  ttl      = 1 # automatic (required when proxied)
  comment  = "managed-by: opentofu (homelab tunnel)"
}

data "cloudflare_zero_trust_tunnel_cloudflared_token" "lab" {
  account_id = var.account_id
  tunnel_id  = cloudflare_zero_trust_tunnel_cloudflared.lab.id
}

output "tunnel_token" {
  value     = data.cloudflare_zero_trust_tunnel_cloudflared_token.lab.token
  sensitive = true
}
