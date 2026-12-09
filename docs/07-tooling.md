# 07 · Tooling

## Shipped with the template

| Tool | What for |
|---|---|
| `make` | Shortcuts: `make` lists them (`tools`, `site`, `bootstrap`, `secrets`, `ui-flux`, ...) |
| **mise** (`.mise.toml`) | Installs the same versions of kubectl, flux, sops, age, k9s, Go and Ansible for everyone |
| **pre-commit** | gitleaks, a check that `*.sops.yml` files are encrypted, and a block on committing rendered router config |
| **Renovate** (`renovate.json`) | Opens PRs to bump charts, images, K3s and Flux Operator. Install the Renovate GitHub app on your private repo. |
| **CI** (`.github/workflows/ci.yml`) | Secret scan, manifest schema validation, ansible-lint, an OpenWrt render from the examples, the rack-LED controller tests |
| `scripts/validate-manifests.sh` | Runs the CI manifest check locally: kustomize build, `${VAR}` substitution, then kubeconform against Kubernetes and CRD schemas |

## Recommended on your laptop (no cluster cost)

| Tool | Why |
|---|---|
| **k9s** | Terminal UI for everything: logs, shell into pods, port-forwards. The one you'll use most. |
| **Headlamp** (desktop app) | A graphical cluster UI with a Flux plugin, using your kubeconfig |
| **Flux web UI** | `make ui-flux`: Flux Operator's built-in UI |
| `flux` CLI | `flux get all -A`, `flux reconcile ks apps --with-source`, `flux logs` |
| `kubectl krew` plugins | `stern` (logs from many pods at once), `neat` (strips noise from `-o yaml`), `view-secret` |
| **popeye** | Scans the cluster for misconfigurations: run it once in a while |

## Worth adding later (in order)

1. **SSO: Authelia + LLDAP** (you ran these in `home-ops`). Put Grafana, Kuma, Homepage and
   AdGuard behind one login with a Traefik ForwardAuth middleware. Authelia can also act as the
   OIDC provider for Grafana and the Flux web UI.
2. **Cloudflare Tunnel** for the public status page, with Cloudflare Access mTLS like before.
3. **traefik-mesh-companion's Kubernetes mode**, for automatic Kuma monitors and DNS.
4. **CloudNativePG**, if an app needs Postgres. It does point-in-time backups to the same
   bucket (watch the 10 GB budget).
5. **NUT** (UPS monitoring), for a clean shutdown on power loss.
6. **Reloader**, to restart pods automatically when their secret or ConfigMap changes.
7. **NetworkPolicies**: default-deny inside namespaces. K3s already enforces them.

## Deliberately not included

| Tool | Why not |
|---|---|
| Rancher | Too heavy for this cluster; k9s and Headlamp cover it |
| Velero | Longhorn backups plus etcd snapshots already cover it |
| kube-prometheus-stack | VictoriaMetrics does the same job for about a third of the RAM |
| system-upgrade-controller | Ansible already handles K3s upgrades (`k3s_server_serial=1`) |
| Cockpit | Another web login on every node; Ansible and k9s cover what it did |
| UFW / Fail2Ban on the nodes | UFW conflicts with K3s networking, and SSH isn't reachable from the internet (router VLANs + NetBird) |
