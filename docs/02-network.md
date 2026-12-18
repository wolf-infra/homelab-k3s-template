# 02 · Network: OpenWrt, VLANs, firewall, DNS

## VLAN plan

| VLAN | Subnet | Purpose | Can open connections to |
|---|---|---|---|
| 10 Trusted | 10.10.10.0/24 | Your household, main SSID | internet, the cluster's apps and DNS, IoT, Gaming, Guest, the router's admin page; with `server_admin`, also SSH and the Kubernetes API |
| 20 Servers | 10.10.20.0/24 | K3s nodes, MetalLB IPs | internet only |
| 30 IoT | 10.10.30.0/24 | 2.4 GHz SSID, isolated | internet only (DNS forced through the router) |
| 40 Gaming | 10.10.40.0/24 | Gaming PC, consoles | internet only (reachable *from* Trusted for Moonlight/Sunshine) |
| 50 Guest | 10.10.50.0/24 | 2.4 GHz SSID, isolated | internet only (DNS forced through the router) |
| 99 Mgmt | 10.10.99.0/24 | Switch admin | internet only (reachable only over NetBird) |

Addressing in every VLAN: `.1` is the router, `.2–.99` are reservations, `.100–.199` is the
DHCP pool. In the Servers VLAN, `.53` is AdGuard and `.200–.250` belong to MetalLB.

All of this lives in the `vlans:` block of `vars.yml`. Change it there, then re-render.

## 1. Render

```sh
cd ansible && ansible-playbook playbooks/openwrt.yml   # writes openwrt/{network,dhcp,firewall,wireless,dropbear}
```

Before applying, copy each radio's `path` from your router's stock `/etc/config/wireless`
into `wifi_radios` in `vars.yml`.

The same run writes `openwrt/wifi-cards.html`: a printable card with a QR code per network in
`wifi_qr` (phone cameras join by scanning it). It contains the passphrases, like the UCI files, so
it stays in the gitignored `openwrt/` folder: print it, don't commit or share it. Needs `qrencode`
(`brew install qrencode` / `apt install qrencode`).

## 2. Apply (carefully: you can lock yourself out)

1. Connect your laptop to **router port lan2–lan4**. Those ports become Trusted access ports,
   so you keep access after the switch to VLANs.
2. Give the router your SSH key first, and check you can log in with it: in LuCI, **System →
   Administration → SSH-Keys**, paste your public key (`~/.ssh/id_ed25519.pub`). The rendered
   `dropbear` turns password logins off, so the key is your way in (LuCI keeps the root password).
3. Back up first: `ssh root@192.168.1.1 sysupgrade -b /tmp/backup.tar.gz` and `scp` it off the router.
4. Copy the files over and reboot:
   ```sh
   scp -O openwrt/{network,dhcp,firewall,wireless,dropbear} root@192.168.1.1:/etc/config/
   ssh root@192.168.1.1 reboot
   ```
5. Reconnect: the router is now `10.10.10.1`.
6. If something goes wrong, use OpenWrt failsafe mode (hold reset during boot) and restore the backup.

## 3. Managed switch (manual, in the switch web UI)

| Port | Mode | VLANs |
|---|---|---|
| 1 (to router lan1) | Trunk | 10, 20, 30, 40, 50, 99 tagged |
| 2–5 (nodes) | Access | 20 untagged (PVID 20) |
| 6 (gaming PC) | Access | 40 untagged (PVID 40) |
| 7–8 | spare / Trusted | 10 untagged |

Give the switch's management interface **VLAN 99** with a reservation at `10.10.99.2`,
then remove it from VLAN 1.

**Easy Smart switches (TL-SG108E and friends)** have no Management VLAN setting: their admin page
answers on *every* VLAN, and with DHCP on it takes whichever VLAN's answer comes first (often
Servers). So give it a **static** address in Mgmt (System → IP Setting: DHCP off, `10.10.99.2`,
gateway `10.10.99.1`), and set `trunk_untagged: mgmt` so Mgmt reaches it on port 1's VLAN 1.
Other VLANs then only reach it through the router, which blocks them. The limit: root on a host in
another VLAN could still talk to it directly with a `10.10.99.x` alias, so give it a long random
password. Leave every port but the trunk out of VLAN 1.

**Disable every port you don't use** (Port Setting → Status: Disable), and keep the router's
Trusted access ports to the one you need (`router_access_ports`): otherwise anyone who plugs a
cable into a spare port lands on Trusted without the Wi-Fi password.

## DNS flow

```
Trusted  ──► AdGuard 10.10.20.53 (direct; router as backup)
others   ──► router dnsmasq ──► AdGuard ──(no answer)──► 1.1.1.1 / 9.9.9.9
```

- The router's `strictorder` setting tries AdGuard first and only uses upstream when AdGuard
  doesn't answer. If the cluster is down, DNS keeps working; ads leak through until it's back.
- `rebind_domain` lets `*.your-domain` resolve to private IPs.
- In AdGuard, add one **DNS rewrite**: `*.your-domain → 10.10.20.200` (Traefik). That makes
  every service reachable by name on the LAN.
- **Names hosted elsewhere** (a GitHub Pages site such as `me.your-domain`, a public website, mail):
  the wildcard would send them to Traefik too. Add one rewrite per name with the answer `A`
  (and one with `AAAA`): AdGuard then keeps the real records from upstream for that name.

## Optional

- **UPnP for consoles (Gaming VLAN):** install `luci-app-upnp` and restrict it to the `gaming` interface.
- **IPv6** is out of scope for v1: the WAN runs IPv4 only.
