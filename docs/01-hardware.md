# 01 · Hardware, sizing and rack

## Reference build

| Part | Reference | Notes |
|---|---|---|
| Rack | 10-inch, 3D-printed, 8U–10U (e.g. PrintableRacks) | Rack: [HexDen](https://github.com/wolf-infra/hexden) |
| Power | Mean Well 24 V (or 20 V) DC PSU + blade-fuse box | One fuse per node; a **UPS** in front is strongly recommended (the single PSU is a single point of failure) |
| Router | OpenWrt, e.g. TP-Link Archer A6 v3 (`ramips/mt7621`, DSA) | 16 MB flash: that's why DNS runs in the cluster |
| Switch | 8-port managed L2+ (e.g. TP-Link TL-SG2008) | VLAN trunk to the router |
| Nodes | 3–5 × 1L mini PC (HP EliteDesk/ProDesk G3/G4 Mini) | One 256 GB SSD each |
| Status LED | RP2040-Zero or Raspberry Pi Pico (or ESP32) + 4 mm WS2812B strip | [printable-mini-rack/hardware/rack-led](https://github.com/wolf-infra/printable-mini-rack/tree/main/hardware/rack-led) |

## Topology

| Nodes | Roles |
|---|---|
| 3 | 3 × `server` (etcd quorum + workloads) |
| 4+ | 3 × `server` on the highest-RAM hosts, the rest `agent` |

## Sizing

| | Minimum | Recommended |
|---|---|---|
| RAM (server) | 8 GB | 16 GB |
| RAM (agent) | 8 GB | 16 GB |
| SSD | 256 GB | 256 GB+, NVMe preferred (etcd is sensitive to fsync latency) |

Platform overhead per node is roughly **1.5–2 GB of RAM** (Debian, K3s/etcd, Longhorn,
MetalLB, NetBird), plus about 600 MB shared across the cluster (Flux, Traefik, cert-manager,
AdGuard). On 4 nodes with 8–16 GB each, about **75–80% of RAM is left for your services**.

## Upgrade path

1. **Start:** single SSDs + Longhorn (this template).
2. **Need bulk storage** (media)? Add an NFS NAS with a `csi-driver-nfs` StorageClass. Keep
   Longhorn for databases and app state.
3. **Optional:** the G3/G4 Mini has both an M.2 slot and a 2.5" bay. A second disk dedicated
   to Longhorn can be added from the Longhorn UI as an extra disk.
