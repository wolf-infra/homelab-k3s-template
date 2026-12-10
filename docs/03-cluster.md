# 03 · Cluster: Debian, K3s, Flux, secrets

## 1. Install Debian on each node

**Unattended install (recommended):** copy `bare-metal/preseed.cfg.example` to `preseed.cfg`
(it's gitignored), then set a password hash and your SSH public key. Copy the Debian 13
netinst ISO, `ventoy.json` and `preseed.cfg` to a [Ventoy](https://www.ventoy.net) USB stick,
then boot each node from it. You get a full-disk LVM install with two volumes (64 GB for the OS, the rest mounted at
`/var/lib/longhorn`), the `debian` user with your key
and passwordless sudo, and SSH. Ansible sets the hostnames afterwards.

**Manual install:** Debian 13 netinst with only **SSH server** selected, a `debian` user, then
`ssh-copy-id debian@<ip>` and a `NOPASSWD` sudoers entry.

Plug each node into a switch port on VLAN 20. It gets the IP reserved in `hosts.yml`.
`prepare` then turns off SSH password login, so check your key works first.

## 2. Secrets

```sh
export SOPS_AGE_KEY="$(op read 'op://Homelab/sops-age-key/password')"
sops ansible/inventory/group_vars/all/secrets.sops.yml      # edit, re-encrypts on save
```

- Ansible decrypts the file automatically through the `community.sops` vars plugin.
- For Kubernetes secrets you add later: name the file `*.sops.yaml` under `kubernetes/` and
  encrypt it with `sops -e -i`. Flux decrypts it using the `sops-age` secret.

## 3. Build

```sh
cd ansible
ansible-galaxy install -r requirements.yml
ansible-playbook playbooks/site.yml
```

`site.yml` runs three steps:

1. **prepare**: installs Longhorn's prerequisites (`open-iscsi`, `nfs-common`), joins NetBird,
   and installs the rack LED udev rule.
2. **k3s-ansible**: installs K3s with Traefik and servicelb turned off, secrets encryption on,
   and etcd snapshots sent to S3.
3. **bootstrap**: installs Flux Operator and seeds the secrets that can't come from git (the
   age key, Flux's git token, the Cloudflare and S3 credentials) plus the `cluster-settings`
   ConfigMap. Then it creates the `FluxInstance`, and Flux syncs `kubernetes/flux`.

The kubeconfig is written to `~/.kube/homelab.yaml` (context `homelab`):

```sh
export KUBECONFIG=~/.kube/homelab.yaml
kubectl get nodes
kubectl -n flux-system get fluxreport/flux -o yaml   # overall sync status
```

## 4. Flux web UI

```sh
kubectl -n flux-system port-forward svc/flux-operator 9080:9080   # http://localhost:9080
```

It's port-forward only on purpose. To expose the UI through Traefik, first set up SSO (see
the Flux Operator web UI docs). Headlamp (desktop app) is a good general-purpose cluster UI
that uses no cluster RAM.

## 5. Verify the chain

1. Run `make ui-adguard` and open http://localhost:3000. In the first-run wizard, keep the web
   UI on port 3000. Then add the DNS rewrite `*.<domain> → <traefik_ip>`. Until that rewrite
   exists, no `<name>.<domain>` resolves on the LAN, so this first visit can't go through Traefik.
2. `https://whoami.<domain>` loads with a valid certificate. That one page proves the AdGuard
   DNS rewrite, MetalLB, Traefik and cert-manager all work.
3. Remove `whoami.yaml` from `kubernetes/apps/kustomization.yaml` once you trust the setup.

## Day-2

| Task | How |
|---|---|
| Upgrade K3s | Bump `k3s_version` (Renovate opens the PR), then `ansible-playbook playbooks/site.yml -e k3s_server_serial=1` |
| Upgrade charts | Renovate PRs on the HelmReleases; merging is the upgrade |
| Add an app | Add a YAML file to `kubernetes/apps/` and list it in `kustomization.yaml` |
| Change a setting | Edit `vars.yml`, then re-run `ansible-playbook playbooks/bootstrap.yml` (it refreshes `cluster-settings`) |
