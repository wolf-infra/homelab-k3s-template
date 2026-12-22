# homelab-k3s-template

An opinionated template for a **10-inch rack K3s homelab** behind an **OpenWrt router with
zero-trust VLAN segmentation**. Click **Use this template** to create your own **private**
repo. This public template holds only `.example` files: no real IPs, MACs, domains or keys.

```mermaid
flowchart LR
  ISP[ISP modem<br/>bridge mode] -->|PPPoE| R[OpenWrt router<br/>nftables, dnsmasq]
  R -->|trunk: all VLANs tagged| SW[Managed L2 switch]
  SW -->|VLAN 20| N1[k3s-srv-01] & N2[k3s-srv-02] & N3[k3s-srv-03] & N4[k3s-agt-01]
  SW -->|VLAN 40| G[Gaming PC]
  R -. Wi-Fi .- T[Trusted 10] & I[IoT 30] & GU[Guest 50]
  NB((NetBird mesh)) -. remote access .- N1 & N2 & N3 & G
```

## The stack and its opinions

| Layer | Choice | Why (details in [docs/00-decisions.md](docs/00-decisions.md)) |
|---|---|---|
| Network | OpenWrt, 6 VLANs, default-deny firewall | Every allowed flow is listed in one rendered file |
| DNS | AdGuard Home **in the cluster** | Trusted VLAN queries it directly; the other VLANs go through the router, which falls back upstream if the cluster is down |
| Nodes | Debian + Ansible + `k3s-io/k3s-ansible` | 3 servers (HA etcd) + N agents; IPs from DHCP reservations |
| GitOps | Flux via **Flux Operator** (with its built-in web UI) | ~200 MB, decrypts SOPS natively |
| Ingress / TLS | Traefik (Helm via Flux) + cert-manager DNS-01 | One cert per hostname, **no ports open to the internet** |
| LoadBalancer | MetalLB L2 | Stable IPs that move with the pod (`.53` DNS, `.200` ingress) |
| Storage | Longhorn, 3 replicas, 15% disk reserve | Survives node loss; heals on its own when a node dies |
| Backups | Opt-in **encrypted** off-site class → R2, sized for the 10 GB free tier | Incremental; a daily tripwire watches the bucket size |
| Observability | Uptime Kuma + VictoriaMetrics/VictoriaLogs + Grafana + Homepage | ~1–1.5 GB of RAM; ntfy alerts + healthchecks.io dead-man switch |
| Secrets | SOPS + age, **age key in 1Password** | Encrypted in git, can't be lost |
| Remote access | NetBird | Nothing on the router is exposed |
| Hardware | 3D-printed rack: [printable-mini-rack](https://github.com/wolf-infra/printable-mini-rack); single-MCU rack status LED, deployed by `kubernetes/apps/rack-led.yaml` | [printable-mini-rack/hardware/rack-led](https://github.com/wolf-infra/printable-mini-rack/tree/main/hardware/rack-led) |

## Layout

```
ansible/       inventory (*.example), playbooks: site (nodes+K3s+Flux), openwrt (render UCI)
kubernetes/    flux/ entry point -> infrastructure/{controllers,configs} -> apps/
openwrt/       rendered router config (gitignored: contains keys)
scripts/       validate-manifests.sh (what CI runs)
bare-metal/    unattended Debian install (preseed + Ventoy)
docs/          step-by-step guides, in order
```

## Quick start

1. **Create your private repo** from this template, clone it, and run `make tools`. It uses
   [mise](https://mise.jdx.dev) to install pinned versions of kubectl, flux, sops, age, k9s and
   Ansible. Install `op` (the 1Password CLI) separately. Run `make` to list every shortcut.
2. **Create the age key** (it lives only in 1Password):
   run `age-keygen -pq=false` (a classic key: age 1.3+ makes post-quantum keys by default, which
   Flux and older SOPS can't read yet), then paste the `AGE-SECRET-KEY-...` line into a 1Password item called
   `sops-age-key` (in its password field) in a `Homelab` vault. Put the **public** key
   (`age1...`) in `.sops.yaml`, copied from `.sops.yaml.example`. For each shell session:
   ```sh
   export SOPS_AGE_KEY="$(op read 'op://Homelab/sops-age-key/password')"
   ```
3. **Fill in config:** copy each `*.example` in `ansible/inventory/` to its real name, then edit
   it, and encrypt the secrets with `sops -e -i ansible/inventory/group_vars/all/secrets.sops.yml`.
4. **Network:** [docs/02-network.md](docs/02-network.md): render and apply the OpenWrt config, then configure the switch.
5. **Cluster:** [docs/03-cluster.md](docs/03-cluster.md): `cd ansible && ansible-galaxy install -r requirements.yml && ansible-playbook playbooks/site.yml`.
6. **Commit your live config** in the private repo (it is gitignored on purpose):
   `git add -f ansible/inventory/hosts.yml ansible/inventory/group_vars/all/{vars,secrets.sops}.yml`,
   then push. Flux syncs from it.

## Guides

0. [Decisions and trade-offs](docs/00-decisions.md)
1. [Hardware, sizing and rack](docs/01-hardware.md)
2. [Network: OpenWrt, VLANs, firewall, DNS](docs/02-network.md)
3. [Cluster: Debian, K3s, Flux, secrets](docs/03-cluster.md)
4. [Storage and backups](docs/04-storage-backups.md)
5. [Remote access: NetBird](docs/05-remote-access.md)
6. [Observability](docs/06-observability.md)
7. [Tooling](docs/07-tooling.md)

## License

GPL-3.0 — see [LICENSE](LICENSE).
