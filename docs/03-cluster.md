# 03 · Cluster: Debian, K3s, Flux, secrets

## 1. Install Debian on each node

Set the two node accounts in `vars.yml` first (see `group_vars/all/users.yml`):

- **runner** (`runner_user`, default `ansible`): what Ansible logs in as. Its own SSH key
  (`runner_ssh_key`, ideally in 1Password's SSH agent with approval per use), accepted only from
  `runner_ssh_from` (NetBird + Trusted), no password, passwordless sudo.
- **admin** (`admin_user`): you. Your SSH keys plus a break-glass key, and a password
  (`admin_password_hash` in the secrets, `openssl passwd -6`) for sudo and the console.

`bare-metal/preseed.cfg.example` needs no editing: the reinstall (or `make preseed` for a USB
stick) renders `preseed.cfg` with the runner account. Each install wipes the whole disk and
creates two volumes: 64 GB for the OS, and the rest mounted at `/var/lib/longhorn`. `prepare`
then adds the admin account and sets the hostname.

### A. The node still boots Linux: over SSH (no USB, no screen)

`playbooks/reinstall.yml` copies the Debian installer and your preseed into `/boot`, makes it
the default boot entry and reboots. The installer wipes the disk, installs, and **powers off**
(about 10 minutes). Power the node back on.

**Out of reach of the LAN** (you manage the node over NetBird only): with `netbird_setup_key` in
the secrets, the reinstall also packs `bare-metal/netbird-firstboot.*` and the key next to the
preseed. On first boot the fresh install joins NetBird under its inventory name, then deletes the
key file, so you reach it again at its NetBird address and run `make site`.

```sh
make reinstall NODE=k3s-srv-01        # a node from hosts.yml

# First move off an old OS, still on its old IP and user (-K if sudo asks for a password):
cd ansible && ansible-playbook playbooks/reinstall.yml -i 192.168.1.50, -u olduser \
  -e @inventory/group_vars/all/vars.yml -e confirm_wipe=192.168.1.50
```

An inventory given as a bare address loads no `group_vars`, hence the `-e @vars.yml` (the
preseed needs the runner account). The secrets aren't loaded either, so this path doesn't pack
the NetBird key: the node comes back on the LAN only.

It refuses to run without `confirm_wipe` set to that exact host, one node per command.

With either method, watch the **first** install to the end on a screen if you can: any
question the preseed doesn't answer (disk choice, network card) stops the installer and it
waits. Over SSH, a node that hasn't powered off after 20 minutes is stuck on such a question.

### B. Blank or dead node: USB stick

Lay out a [Ventoy](https://www.ventoy.net) USB stick like this:

```
/debian-13-amd64-netinst.iso     # rename the downloaded ISO to exactly this
/ventoy/ventoy.json              # from bare-metal/
/ventoy/preseed.cfg              # from `make preseed`
/ventoy/debian-grub.cfg          # from bare-metal/ventoy/
```

**BIOS:** leave the defaults (internal disk first). The setting that matters, power on after a
power cut, is set by Ansible later on HP EliteDesk/ProDesk Minis (through the `hp-bioscfg` driver).
On other brands, set it once by hand.

**Booting from the stick** needs a keyboard and screen for about a minute:

1. Plug in the stick, power on, and press **F9** (HP) to pick the USB stick once.
2. With Secure Boot on, Ventoy asks once per machine to enroll its key: choose
   *Enroll key from disk* → `ENROLL_THIS_KEY_IN_MOKMANAGER.cer`, then reboot and press F9 again.
3. The install starts on its own and the node **powers off** when it's done (about 10 minutes).
   Pull the stick and power it back on.

**Manual install:** Debian 13 netinst with only **SSH server** selected, the runner user, then
`ssh-copy-id <runner>@<ip>` with the runner key and a `NOPASSWD` sudoers entry.

Plug each node into a switch port on VLAN 20. It gets the IP reserved in `hosts.yml`.
`prepare` then turns off SSH password login and allows only the two accounts, so check both
keys work first.

## 2. Secrets

```sh
export SOPS_AGE_KEY="$(op read 'op://Homelab/sops-age-key/password')"
sops ansible/inventory/group_vars/all/secrets.sops.yml      # edit, re-encrypts on save
```

- Ansible decrypts the file automatically through the `community.sops` vars plugin.
- For Kubernetes secrets you add later: name the file `*.sops.yaml` under `kubernetes/` and
  encrypt it with `sops -e -i`. Flux decrypts it using the `sops-age` secret.

## 3. Build

**Reach the nodes first.** Ansible SSHes to each node, and `bootstrap` runs `kubectl` from your
machine against the first server's **LAN** address (`api_endpoint`). The default firewall lets
Trusted reach only the cluster's apps and DNS, not SSH or the API. Pick one:

- **From the LAN:** add `server_admin: true` to your VLAN in `vlans:` and re-apply the OpenWrt
  config ([02-network.md](02-network.md)).
- **Over NetBird** (off the LAN, or to keep the default firewall): the nodes are already on
  NetBird (reinstall with `netbird_setup_key`), `ansible_host` is their NetBird name, and the
  NetBird **route to the Servers subnet and its access policy exist before `site.yml`**
  ([05-remote-access.md](05-remote-access.md), steps 3 and 5).

`bootstrap` checks that the API answers and stops with a hint if it doesn't.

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

## Your private repo and your own services

Flux syncs from **your private repo** (`git_repo_url`), created from this template:

```sh
gh repo create you/homelab --private --template studiodrave/homelab-k3s-template --clone
cd homelab && git remote add upstream https://github.com/studiodrave/homelab-k3s-template.git
git add -f ansible/inventory/hosts.yml ansible/inventory/group_vars/all/vars.yml \
  ansible/inventory/group_vars/all/secrets.sops.yml .sops.yaml
```

- **Template updates:** `git pull upstream main`, one merge, no copied commits.
- **Your own services:** manifests under `kubernetes/local/`, listed in its
  `kustomization.yaml`. Flux deploys them after the infrastructure, with the same `${VARS}` and
  SOPS decryption. The template keeps that folder empty, so updates never conflict with it.
- **Flux's token** (`flux_git_token`): a fine-grained GitHub token with read-only *Contents* on
  that one repo.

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
| Rebuild a node | `kubectl drain <node> --ignore-daemonsets --delete-emptydir-data`, `kubectl delete node <node>` (K3s also drops its etcd member), `make reinstall NODE=<node>`, power on, then `make site`. Longhorn re-replicates its volumes on its own |
| Change a setting | Edit `vars.yml`, then re-run `ansible-playbook playbooks/bootstrap.yml` (it refreshes `cluster-settings`) |
