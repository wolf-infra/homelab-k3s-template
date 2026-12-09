# 06 · Observability

| Question | Tool | Where |
|---|---|---|
| Is it up? | **Uptime Kuma** | `https://kuma.<domain>`, with status pages |
| How is it doing? | **VictoriaMetrics + Grafana** | `https://grafana.<domain>` |
| What did it log? | **VictoriaLogs** (vlagent on every node) | Grafana → Explore → VictoriaLogs |
| Is something wrong? | **Alertmanager** → ntfy push | `ntfy_url` |
| Is the cluster itself dead? | **healthchecks.io** (dead-man switch) | `healthchecks_ping_url` |
| What's in the lab? | **Homepage** | `https://home.<domain>` |

Everything except Uptime Kuma, Homepage and AdGuard comes from **one chart**
(`victoria-metrics-k8s-stack`, in `kubernetes/apps/monitoring.yaml`), which covers metrics,
logs, rules, Alertmanager and Grafana. Estimated footprint: about **1–1.5 GB of RAM** across the cluster.

## Why VictoriaMetrics/VictoriaLogs and not Prometheus/Loki

- **Same queries:** VictoriaMetrics speaks PromQL, so dashboards and alert rules carry over.
- **About a third of the RAM.**
- **Logs from the same chart:** no separate Loki and Alloy charts to wire together.
- **Bounded disk use:** metrics keep 30 days, logs keep 14 days, and log storage is
  hard-capped at 8 GiB. Both live on `longhorn-bulk`, which isn't backed up.
- **Switching back to Loki** is possible: turn off `vlsingle`/`vlagent` and add the Loki and Alloy charts.

## Alerts

- **The default kube-prometheus rules** (node not ready, disk filling, crash-looping pods,
  ...) are installed by the chart's sync job.
- **Homelab rules** (in `monitoring.yaml`): a Longhorn volume degraded or faulted, a Longhorn
  disk over 80%, a certificate expiring in under 14 days (meaning renewal is failing).
- **Flux sync failures** are sent by Flux to Alertmanager
  (`kubernetes/infrastructure/configs/flux-alerts.yaml`), so they arrive on the same ntfy topic.
- **Notifications** use [ntfy](https://ntfy.sh): install the phone app and subscribe to the
  topic in `ntfy_url`. The topic name acts as the password, so make it long and random.
  Another channel (Pushover, Telegram, email) is a one-receiver change in
  `ansible/playbooks/templates/alertmanager.yaml.j2`.
- **The dead-man switch:** the `Watchdog` alert always fires, and Alertmanager forwards it to
  healthchecks.io every 2 minutes. On healthchecks.io, create a check with a 5-minute period
  and a 5-minute grace time. If the pings stop, healthchecks.io notifies you from outside the cluster.

## Uptime Kuma

- Its data is on `longhorn-offsite`, so the monitors and their history are backed up to R2.
- It receives the **R2 backup budget** push monitor ([04](04-storage-backups.md)).
- Once traefik-mesh-companion has its Kubernetes mode, monitors register themselves from
  Ingress annotations, the same way they did with Docker labels.

## Homepage

Add these annotations to any Ingress and it shows up on the page:

```yaml
gethomepage.dev/enabled: "true"
gethomepage.dev/name: Grafana
gethomepage.dev/group: Observability
gethomepage.dev/icon: grafana.png
```

## Dashboards to import (Grafana → Dashboards → Import)

| Dashboard | grafana.com ID |
|---|---|
| Longhorn | 13032 |
| Traefik (Kubernetes) | 17347 |

Your old Traefik dashboard JSON from `home-ops` works too. To keep a dashboard in git, store
its JSON in a ConfigMap labeled `grafana_dashboard: "1"` and the Grafana sidecar loads it.
