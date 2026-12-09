#!/usr/bin/env bash
# Builds every Flux path, fills ${VARS} with example values (as Flux would from
# cluster-settings) and validates the result against Kubernetes + CRD schemas.
set -euo pipefail
cd "$(dirname "$0")/.."

export DOMAIN=lab.example.com ACME_EMAIL=admin@example.com TIMEZONE=UTC ALERT_PROVIDER=discord \
  METALLB_RANGE=10.10.20.200-10.10.20.250 TRAEFIK_IP=10.10.20.200 ADGUARD_IP=10.10.20.53 \
  LONGHORN_BACKUP_TARGET=s3://bucket@auto/longhorn \
  RACK_LED_NODE=k3s-srv-01 RACK_LED_SLOTS=k3s-srv-01 RACK_LED_IMAGE=ghcr.io/example/rack-led:latest
vars='${DOMAIN} ${ACME_EMAIL} ${TIMEZONE} ${ALERT_PROVIDER} ${METALLB_RANGE} ${TRAEFIK_IP} ${ADGUARD_IP} ${LONGHORN_BACKUP_TARGET} ${RACK_LED_NODE} ${RACK_LED_SLOTS} ${RACK_LED_IMAGE}'

{
  for d in kubernetes/infrastructure/controllers kubernetes/infrastructure/configs kubernetes/apps; do
    kubectl kustomize "$d"; echo '---'
  done
  for f in kubernetes/flux/*.yaml kubernetes/apps/rack-led.yaml; do cat "$f"; echo '---'; done
} | envsubst "$vars" | kubeconform -strict -summary -ignore-missing-schemas \
    -schema-location default \
    -schema-location 'https://raw.githubusercontent.com/datreeio/CRDs-catalog/main/{{.Group}}/{{.ResourceKind}}_{{.ResourceAPIVersion}}.json'
