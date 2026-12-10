# 04 · Storage and backups

## Longhorn

| Setting | Value | Why |
|---|---|---|
| Disk reservation | 15% of the `longhorn` volume (~28 GB) | Replica rebuilds always have room and the filesystem never fills up. The OS has its own 64 GB volume, so Longhorn can't starve it |
| Usable per node | ~175 GiB | |
| Default replicas | 3 | Data survives losing any two nodes |
| Effective capacity | (nodes × 175 GiB) / replicas | 4 nodes, 3 replicas ≈ 233 GiB of redundant data |

**3-node cluster that needs more than ~175 GiB?** Lower `defaultClassReplicaCount` and
`defaultReplicaCount` to `2` in `kubernetes/infrastructure/controllers/longhorn.yaml`, or
better, add an NFS NAS for bulk data ([01](01-hardware.md#upgrade-path)).

UI: `kubectl -n longhorn-system port-forward svc/longhorn-frontend 8080:80`. Longhorn's UI
has no login, so it's never exposed through Traefik.

## Storage classes

| Class | Replicas | Snapshots / backups | Use for |
|---|---|---|---|
| `longhorn` (default) | 3 | daily local snapshot, keeps 3 | general app data |
| `longhorn-offsite` | 3 | **encrypted backup to R2**: daily (keeps 7) + weekly (keeps 2) | state you can't lose: AdGuard, Uptime Kuma, SSO, small databases |
| `longhorn-bulk` | 2 | none | metrics, logs, caches, anything you can rebuild |

All three classes keep a replica on the pod's own node where possible (`best-effort` data
locality), so reads don't cross the 1 GbE network. When a node dies, Longhorn deletes the
stuck pods so they restart elsewhere with their volume (`nodeDownPodDeletionPolicy`).

## Off-site backups within R2's 10 GB free tier

**How Longhorn backups work (and how they compare to restic):**
- **Incremental:** each volume is cut into 2 MiB blocks. A backup uploads only the blocks that
  changed since the previous backup, and later backups reuse the blocks already in the bucket.
  Deleting an old backup removes only the blocks no remaining backup still uses.
- **Not deduplicated across volumes:** restic deduplicates every file across everything it
  backs up; Longhorn only reuses blocks within the same volume.
- **Encryption:** unlike restic, Longhorn doesn't encrypt backups itself. Volumes on
  `longhorn-offsite` are encrypted on disk (LUKS), so what lands in R2 is already encrypted.
  The key (`longhorn_crypto_key`) lives in `secrets.sops.yml`, whose age key is in 1Password.
  Lose the key and those backups can't be read.
- **What costs space:** bucket size ≈ the current data of each offsite volume + the blocks that
  changed during the retention window. Small, slow-changing app state fits easily. Metrics and
  logs would churn through 10 GB, which is why `longhorn-bulk` never goes off-site.

| What | Where | Rough size |
|---|---|---|
| etcd snapshots (compressed, last 5) | `s3://<bucket>/etcd/` | tens of MB |
| `longhorn-offsite` volumes | `s3://<bucket>/longhorn/` | data + changes over the retention window |

**Tripwire:** the `backup-guard` CronJob measures the whole bucket every day and reports to an
Uptime Kuma **push monitor**. It turns DOWN above `backup_budget_gb` (9 by default), and Kuma
also alerts if the daily report stops arriving. Going over isn't a disaster: R2 charges about
US$0.015 per GB-month beyond the free 10 GB.

Setup: in Uptime Kuma, create a **Push** monitor with a 25-hour heartbeat and put its URL in
`backup_guard_push_url` in `secrets.sops.yml`.

## Restore drills (do one before you need it)

- **A single volume:** Longhorn UI → Backup → pick a backup → Restore, then point the app's PVC at the restored volume. Encrypted volumes restore through the same `longhorn-offsite` class, so the `longhorn-crypto` secret has to exist first (`make bootstrap` creates it).
- **The whole cluster:** reinstall the nodes, then on the first server run
  `k3s server --cluster-reset --etcd-s3 ... --cluster-reset-restore-path=<snapshot>`
  ([K3s docs](https://docs.k3s.io/datastore/backup-restore)), then re-run `site.yml`.
  Flux reconciles everything else from git.
