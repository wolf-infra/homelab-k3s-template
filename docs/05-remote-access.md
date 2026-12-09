# 05 · Remote access: NetBird

Nothing on the router is exposed to the internet: no port forwards and no VPN listening on the WAN.

## Setup

1. Use **NetBird Cloud** (free tier) or self-host the management server **outside this
   cluster**. Otherwise you lose remote access exactly when the cluster breaks.
2. Create a reusable **setup key** that auto-assigns the group `homelab-nodes`, and put it in
   `secrets.sops.yml` as `netbird_setup_key`. `site.yml` joins every node.
3. **Network route:** `10.10.20.0/24` with routing peer group `homelab-nodes`. Every node can
   route, so losing one doesn't cut access.
4. **DNS:** add a nameserver group that sends `your-domain` to `10.10.20.53` (AdGuard), so
   service names resolve the same way remotely as on the LAN.
5. **Access policy:** allow only your user's devices to reach `homelab-nodes`.

## Gaming PC

Install NetBird on the PC itself. Moonlight/Sunshine then works remotely over the mesh, and
no UPnP or port forward is needed for remote play.

## traefik-mesh-companion (optional)

[traefik-mesh-companion](https://github.com/wolf-infra/traefik-mesh-companion) (TMC) syncs
Traefik hostnames to NetBird DNS, Cloudflare and Uptime Kuma/Gatus. With `WATCHER=kubernetes`
it discovers `Ingress` and `IngressRoute` objects through the API server, with read-only RBAC.
It never touches certificates: cert-manager keeps owning TLS.

Name resolution is already covered by the AdGuard wildcard rewrite plus the NetBird nameserver
group above, so here TMC is mainly useful for **monitors** (Kuma/Gatus) and **Cloudflare Tunnel
records**. To enable it:

1. Copy `deploy/kubernetes/traefik-mesh-companion.yaml` from the TMC repo to
   `kubernetes/apps/traefik-mesh-companion.yaml` and add it to `kubernetes/apps/kustomization.yaml`.
2. Put the tokens (`CLOUDFLARE_API_TOKEN`, `KUMA_URL`, `KUMA_USERNAME`, `KUMA_PASSWORD`, …) in a
   Secret named `traefik-mesh-companion` in `kubernetes/apps/traefik-mesh-companion.sops.yaml`.
   Flux decrypts it.
3. Keep `INTERNAL_PROVIDER=none`, and set `EXTERNAL_PROVIDER=cloudflare` and/or
   `MONITOR_PROVIDER=kuma`. Leave `DRY_RUN=true` for the first rollout and read the logs.
4. Every host is internal by default. Publish one through the tunnel with the annotation
   `mesh.dns.external: "true"` on its Ingress/IngressRoute. The tunnel's own ingress rules
   still decide what is actually reachable.

## Optional: publishing something to the internet

Use a **Cloudflare Tunnel** (`cloudflared` deployment) for the specific hostnames you want
public. The router still needs no open ports.
