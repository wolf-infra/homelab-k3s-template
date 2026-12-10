# 03 · Cluster: Debian, K3s, Flux, secrets

## 1. Install Debian on each node

**Unattended install (recommended).** Copy `bare-metal/preseed.cfg.example` to `preseed.cfg`
(it's gitignored), then set a password hash and your SSH public key. Lay out a
[Ventoy](https://www.ventoy.net) USB stick like this:

```
/debian-13-amd64-netinst.iso     # rename the downloaded ISO to exactly this
/ventoy/ventoy.json              # from bare-metal/
/ventoy/preseed.cfg              # your filled-in copy
/ventoy/debian-grub.cfg          # from bare-metal/ventoy/
```

Each install wipes the whole disk and creates two volumes: 64 GB for the OS, and the rest
mounted at `/var/lib/longhorn`. You also get the `debian` user with your key, passwordless
sudo and SSH. Ansible sets the hostnames afterwards.

**BIOS:** leave the defaults (internal disk first). The setting that matters, power on after a
power cut, is set by Ansible later on HP EliteDesk/ProDesk Minis (through the `hp-bioscfg` driver).
On other brands, set it once by hand.

**First install of each node** needs a keyboard and screen for about a minute:

1. Plug in the stick, power on, and press **F9** (HP) to pick the USB stick once.
2. With Secure Boot on, Ventoy asks once per machine to enroll its key: choose
   *Enroll key from disk* → `ENROLL_THIS_KEY_IN_MOKMANAGER.cer`, then reboot and press F9 again.
3. The install starts on its own and the node **powers off** when it's done (about 10 minutes).
   Pull the stick and power it back on.

Watch the **first** node through to the end: any question the preseed doesn't answer (disk
choice, network card) stops the install and waits.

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
