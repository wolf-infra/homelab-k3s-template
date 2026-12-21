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
apt-get install -y netbird
netbird service install || true
netbird service start || true
netbird up --disable-dns --setup-key "$key" --hostname "$name"   # keep the router's DNS
rm -f /etc/netbird-setup-key
systemctl disable netbird-firstboot.service
