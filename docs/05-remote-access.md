# 05 · Remote access: NetBird

Nothing on the router is exposed to the internet: no port forwards and no VPN listening on the WAN.

## Setup

1. Use **NetBird Cloud** (free tier) or self-host the management server **outside this
   cluster**. Otherwise you lose remote access exactly when the cluster breaks.
2. Create a reusable **setup key** that auto-assigns a group for the nodes (`homelab-nodes`
   below; any name works, e.g. an existing `Servers` group), and put it in `secrets.sops.yml`
   as `netbird_setup_key`. `site.yml` joins every node, and a reinstall rejoins on first boot.
3. Create a **service user** with the **Network Admin** role, give it an access token and put
   that in `secrets.sops.yml` as `netbird_api_token`. It stays on your machine, never in the
   cluster.
4. Run `make netbird` (`make netbird CHECK=1` shows the plan first), **before** `site.yml` if
   you manage the nodes over NetBird: its last step runs `kubectl` from your machine against the
   first server's LAN address. OpenTofu applies
   `netbird/main.tf` with the official provider, values from `vars.yml`, state in the
   etcd-backup bucket (`netbird/terraform.tfstate`). It manages only these objects:

   - **Servers LAN** network: `10.10.20.0/24` plus the pod network (`k3s_pod_cidr`), with
     every server as a routing peer (metric 100, 200, ... in inventory order), so losing one
     doesn't cut access. A server that hasn't joined NetBird yet is picked up on the next run.
   - **Mgmt** network (switch and router admin): `10.10.99.0/24` with **masquerade off**, the
     `netbird_mgmt_peers` as routing peers, metric 1, 2, 3 in the same order. The switch UI
     (`10.10.99.2`) and LuCI/SSH on the router then work remotely.
   - **Policies:** your own devices (`netbird_managers_group`, a group you create) reach the
     servers on TCP `netbird_admin_ports` (22, 80, 443, 6443), the Traefik pod ports and
     UDP/TCP 53, and Mgmt on TCP 22/80/443. They also reach the nodes themselves
     (`netbird_servers_group`, the setup key's group) on `netbird_admin_ports` plus ping, so
     `ssh <node>` by NetBird name works from anywhere, peer to peer, without a routing peer. No nodes-to-nodes policy: the cluster talks over
     the LAN, and without one a leaked setup key enrolls a machine that can reach nothing.
   - **DNS:** a nameserver group that sends `your-domain` to AdGuard (`adguard_ip`), so service
     names resolve the same way remotely as on the LAN. And DNS management is off for the
     nodes' group: NetBird would otherwise rewrite their `resolv.conf` with its peer domain as
     search domain, which pods inherit (`ndots:5`), so external names like `api.cloudflare.com`
     could resolve to Traefik through a wildcard rewrite.

   Manage nodes from outside the LAN with `ansible_host` set to their NetBird name and their LAN
   address in `lan_ip` (see `hosts.yml.example`).

### Why the pod network and the LoadBalancer fix

A LoadBalancer IP (Traefik, AdGuard) is DNAT-ed to a pod on the routing peer, and NetBird filters
after that, so the pod network is a resource too. NetBird's forward guard also drops that DNAT-ed
traffic ([netbird#6022](https://github.com/netbirdio/netbird/issues/6022)): `prepare.yml`
installs `netbird-lb-fix.service`, a small nft table that re-marks it for the MetalLB IPs only.
Side effect: NetBird's port rules don't apply to the LoadBalancer IPs. Remove it once
[netbird#6802](https://github.com/netbirdio/netbird/pull/6802) ships.

### Mgmt: masquerade and failover

- **Why masquerade off:** the router sees NetBird's own addresses (`100.64.0.0/10`) and its
  firewall lets only that range into Mgmt, on ports 22/80/443. Ordinary node and pod traffic
  comes from `10.10.20.x` and stays blocked, so a compromised container still can't reach the
  admin pages.
- **Failover:** replies need a way back, so the router routes `100.64.0.0/10` to a floating IP
  (`netbird_mgmt_vip`) that keepalived keeps on the first healthy node in the list. NetBird
  clients pick the same node (lowest metric among connected peers). When that node or its
  NetBird goes down, both move to the next node, usually within a minute, and move back when it
  returns.

## NetBird and k3s share the firewall

NetBird's default nftables backend writes rules that k3s's network policy controller
(kube-router, through iptables-nft) can't parse: k3s crash-loops with `Parsing nftables rule
failed` in `journalctl -u k3s`. `prepare.yml` and the reinstall's first boot therefore install
`iptables` and set `NB_SKIP_NFTABLES_CHECK=true` in
`/etc/systemd/system/netbird.service.d/10-iptables.conf` **before** NetBird first starts, so
fresh nodes never hit this.

A node that already runs NetBird on nftables keeps doing so until NetBird restarts. To switch it:

1. Work from the **console or over the LAN** (SSH to its `10.10.20.x` address), never over
   NetBird: the switch drops the node off NetBird until it reconnects, and if anything goes
   wrong it stays off.
2. Run `prepare.yml` against it, or create the drop-in by hand and `apt install iptables`.
3. **Reboot** (`sudo systemctl reboot`). Nothing persists NetBird's nftables tables, so the node
   comes back clean and NetBird and k3s start on iptables. Don't restart NetBird in place and
   don't delete `table ip netbird`/`table ip6 netbird` or any other rules by hand.
4. Check: `systemctl show k3s -p NRestarts` stays at 0, `netbird status` says
   `Management: Connected`, and `sudo nft list tables` has no `netbird` table.

## Gaming PC

Install NetBird on the PC itself. Moonlight/Sunshine then works remotely over the mesh, and
no UPnP or port forward is needed for remote play.

## traefik-mesh-companion (optional)

[traefik-mesh-companion](https://github.com/wolf-infra/traefik-mesh-companion) (TMC) syncs
Traefik hostnames to NetBird DNS, Cloudflare and Uptime Kuma/Gatus. With `WATCHER=kubernetes`
it discovers `Ingress` and `IngressRoute` objects through the API server, with read-only RBAC.
It never touches certificates: cert-manager keeps owning TLS.

Name resolution is already covered by the AdGuard wildcard rewrite plus the NetBird nameserver
group above, and public DNS by `make cloudflare` (below), so here TMC is for **monitors**
(Kuma/Gatus). To enable it:

1. Copy `deploy/kubernetes/traefik-mesh-companion.yaml` from the TMC repo to
   `kubernetes/apps/traefik-mesh-companion.yaml` and add it to `kubernetes/apps/kustomization.yaml`.
2. Put the tokens (`KUMA_URL`, `KUMA_USERNAME`, `KUMA_PASSWORD`, …) in a
   Secret named `traefik-mesh-companion` in `kubernetes/apps/traefik-mesh-companion.sops.yaml`.
   Flux decrypts it.
3. Set `INTERNAL_PROVIDER=none`, `EXTERNAL_PROVIDER=none` and `MONITOR_PROVIDER=kuma`. Leave
   `DRY_RUN=true` for the first rollout and read the logs.

## Optional: publishing something to the internet

Use the **Cloudflare Tunnel** for the specific hostnames you want public. `cloudflared` only
connects out, so the router still needs no open ports. `public_hosts` (vars.yml) is the only
switch: each listed name gets a proxied CNAME to the tunnel and a rule forwarding it to Traefik;
anything else gets no DNS and a 404.

To set it up:

1. Give `cloudflare_api_token` the **Account > Cloudflare One / Zero Trust > Cloudflare Tunnel >
   Edit** permission (an account policy, next to its zone DNS permissions), and set
   `cloudflare_account_id` and `public_hosts` in vars.yml.
2. `make cloudflare`: OpenTofu creates the tunnel, its rules and the DNS records (state in the
   backup bucket), then puts the tunnel token in the `cloudflared` Secret.
3. Uncomment `cloudflared.yaml` in `kubernetes/apps/kustomization.yaml`.

cloudflared talks HTTPS to Traefik with the requested host as SNI, so it gets and checks the
same Let's Encrypt certificate a browser would.

### The public status page

`status.<domain>` is Uptime Kuma's status page, for checking on the lab from a phone without the
VPN. It shows two views at one address:

- **From the internet** (through the tunnel): the page `status`, with only the monitors annotated
  `mesh.kuma.pages: status` (out of the box, `Cluster`). Its Ingress only passes the paths a status
  page uses; the dashboard, login and admin socket 404.
- **From the LAN or NetBird** (AdGuard resolves it to Traefik): the page `lab`, with every monitor,
  and the rest of Kuma behind it. Traefik tells the two apart by source address: tunnel traffic
  comes from the cloudflared pods (`k3s_pod_cidr`), everything else is local.

traefik-mesh-companion creates both pages, a monitor for every Ingress, and the page's domain
mapping (`kubernetes/apps/uptime-kuma.yaml`, `traefik-mesh-companion.yaml`).

### Direct hosts (game servers)

The tunnel only carries web traffic. For anything else, such as a game server on its own MetalLB
IP, list it in `vars.yml`:

- `direct_hosts: [mc]` gives `mc.<domain>` a DNS-only A record on the home IP, kept current by
  `kubernetes/apps/ddns.yaml` (uncomment it, then `make bootstrap`). Anyone can look up that name
  and see the home IP.
- `port_forwards` adds a WAN redirect to the rendered OpenWrt firewall, and lets VLANs with
  `services` or `games` reach it at home. Behind the ISP router (`wan_proto: dhcp`), forward the
  same ports there to this router's WAN address too.
- At home, add an AdGuard rewrite `mc.<domain>` to the forward's IP: AdGuard's wildcard otherwise
  sends it to Traefik.

Deployments meant to be started and stopped by hand (game servers) leave out `replicas`, so Flux
doesn't undo a start or stop from Headlamp. Bind `headlamp-scale` in their namespace.
