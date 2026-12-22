#!/bin/sh
# First boot after a remote reinstall: join NetBird so the node is reachable again without the
# LAN (the reinstall wipes the old NetBird). Same apt source as prepare.yml, so it takes over later.
# The setup key and hostname come from reinstall.yml (packed next to the preseed); the key file is
# deleted once the node has joined.
set -eu
key=$(cat /etc/netbird-setup-key)
name=$(cat /etc/netbird-hostname)
apt-get update
apt-get install -y curl
mkdir -p /etc/apt/keyrings
curl -fsSL https://pkgs.netbird.io/debian/public.key -o /etc/apt/keyrings/netbird.asc
cat > /etc/apt/sources.list.d/netbird.sources <<EOF
Types: deb
URIs: https://pkgs.netbird.io/debian
Suites: stable
Components: main
Signed-By: /etc/apt/keyrings/netbird.asc
EOF
apt-get update
# NetBird uses iptables, like k3s's kube-router: same drop-in as prepare.yml (reasons there).
# It and iptables come before the package, whose install already starts NetBird.
apt-get install -y iptables
mkdir -p /etc/systemd/system/netbird.service.d
printf '[Service]\nEnvironment=NB_SKIP_NFTABLES_CHECK=true\n' > /etc/systemd/system/netbird.service.d/10-iptables.conf
systemctl daemon-reload
apt-get install -y netbird
netbird service install || true
netbird service start || true
netbird up --disable-dns --setup-key "$key" --hostname "$name"   # keep the router's DNS
rm -f /etc/netbird-setup-key
systemctl disable netbird-firstboot.service
