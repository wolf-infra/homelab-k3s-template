# openwrt/ (generated, gitignored)

`ansible-playbook playbooks/openwrt.yml` renders `network`, `dhcp`, `firewall`, `dropbear` and `wireless` (or `wireless.sh`)
here. They contain your PPPoE password and Wi-Fi keys in plaintext: **never commit them**
(the pre-commit hook blocks it). Applying them is a manual step, see
[docs/02-network.md](../docs/02-network.md).
