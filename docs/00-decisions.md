# 00 · Decisions and trade-offs

Each choice below is the template's default. Each one includes the main alternative and the
reasons for picking the default, so you can disagree with full information.

## GitOps: Flux (via Flux Operator) over ArgoCD

**What GitOps means here:** the git repo describes what the cluster should run. A controller
inside the cluster pulls the repo and makes the cluster match it. You push commits instead of
running `kubectl apply`, and if you rebuild the cluster, it converges back to the repo.

| Option | RAM | For | Against |
|---|---|---|---|
| Ansible applies manifests | 0 | Nothing new to learn | Nothing reconciles on its own: manual changes go unnoticed |
| K3s auto-deploy folder | 0 | Built into K3s | Push-based; deleting a file doesn't delete the resource |
| **Flux** | ~200 MB | Lightest real option, native SOPS, built-in web UI (Flux Operator) | CLI-first |
| ArgoCD | 0.6–1 GB | Best UI | Heaviest; SOPS needs a plugin |

We don't write our own engine. It would run with cluster-admin rights, and one bug in its
delete logic could wipe every app. If you want custom tooling, build it *on top of* Flux's
status (read-only), the same way traefik-mesh-companion builds on top of Traefik.

## Ingress and TLS: our own Traefik + cert-manager

- K3s's bundled Traefik is turned off (`disable: [traefik]`), and Traefik is installed through
  a Flux HelmRelease instead. Its version and config then live in git and don't move with K3s upgrades.
- **cert-manager** issues **one certificate per hostname** through a Let's Encrypt DNS-01
  challenge. Port 80/443 is never opened to the internet. Traefik's built-in ACME is avoided
  because the open-source edition can't share certificates between replicas.
- Trade-off: every hostname shows up in public Certificate Transparency logs (crt.sh). If you
  want to keep the names private, switch to a wildcard certificate.
- The Cloudflare token must be scoped to **DNS Edit on one zone**.

## LoadBalancer: MetalLB L2 over K3s servicelb

`servicelb` opens the port on every node's IP, so DNS would point at *a node*, and that node
dying would take DNS down. MetalLB gives a service its **own IP** that moves to whichever node
runs the pod. AdGuard is on `10.10.20.53` and Traefik on `10.10.20.200`.

Both use `externalTrafficPolicy: Local` so apps see the real client IP. MetalLB then only
announces the IP from a node running a ready pod. Losing a node is still fine:

- **Traefik** runs 2 replicas, forced onto different nodes. If the announcing node dies, MetalLB
  moves the IP to the other replica's node within seconds.
- **AdGuard** is a single pod. The IP follows it once it restarts elsewhere (a few minutes,
  while Longhorn re-attaches its volume). Clients fall back to the router's DNS in the meantime.

## DNS: AdGuard in the cluster, per-VLAN paths

| VLAN | Path | New firewall hole |
|---|---|---|
| Trusted | AdGuard directly, router as backup | none (Trusted can already reach everything) |
| IoT, Gaming, Guest, Servers | Router → AdGuard → falls back upstream | none (only the router talks to AdGuard) |

IoT and Guest can't send DNS or DNS-over-TLS (853) to the internet, so they can't bypass the
block lists. DNS-over-HTTPS can't be blocked cleanly, so that gap is accepted.
"Zero trust" here means **deny by default, allow listed flows**, not "no flows".

## Secrets: SOPS + age, key in 1Password

| Option | Verdict |
|---|---|
| **SOPS + age** | One tool for both Ansible and Flux, no server to run, readable diffs. The risk of losing the key is solved by storing it in 1Password |
| Ansible Vault + SealedSecrets | Two systems with two keys, and SealedSecrets are tied to one cluster |
| External Secrets + 1Password | Good upgrade path; adds an operator and a dependency on a SaaS service |
| Vault/OpenBao | Overkill; needs unsealing after every reboot |

## Node IPs: OpenWrt DHCP reservations

Debian stays stock, and the router config rendered from `hosts.yml` is the single source of truth.

## Sizing: 3 servers, N agents, Longhorn 3×

- Run 3 servers. Never 2 or 4: etcd needs an odd number of members, and 4 tolerates no more
  failures than 3. Servers also run workloads.
- Longhorn reserves 15% of its own volume on each disk and keeps 3 replicas by default. Details in [04](04-storage-backups.md).

## Remote access: NetBird, nothing exposed

Every node is a NetBird peer, and the nodes advertise the servers subnet to the mesh, with
failover between them. The NetBird management server runs **outside** the cluster
(NetBird Cloud or another host), so you keep remote access when the cluster is down.
