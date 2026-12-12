#!/usr/bin/env python3
"""Render every HelmRelease in a manifest stream (stdin) with `helm template`, as Flux would.

Reads the substituted output of validate-manifests.sh, resolves each release's HelmRepository,
and prints all rendered charts to stdout (for kubeconform). Exits non-zero if any chart fails.
"""
import os
import re
import subprocess
import sys
import tempfile

import yaml

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
versions = open(os.path.join(root, "ansible/inventory/group_vars/all/versions.yml")).read()
kube = re.search(r"k3s_version:\s*v?([0-9.]+)", versions).group(1)

docs = [d for d in yaml.safe_load_all(sys.stdin) if d]
repos = {(d["metadata"]["namespace"], d["metadata"]["name"]): d["spec"]["url"]
         for d in docs if d.get("kind") == "HelmRepository"}

failed = False
for d in docs:
    if d.get("kind") != "HelmRelease":
        continue
    meta, chart = d["metadata"], d["spec"]["chart"]["spec"]
    repo = repos[(chart["sourceRef"].get("namespace", meta["namespace"]), chart["sourceRef"]["name"])]
    with tempfile.NamedTemporaryFile("w", suffix=".yaml") as values:
        yaml.safe_dump(d["spec"].get("values", {}), values)
        values.flush()
        r = subprocess.run(
            ["helm", "template", meta["name"], chart["chart"], "--repo", repo,
             "--version", str(chart["version"]), "-n", meta["namespace"], "-f", values.name,
             "--include-crds", "--kube-version", kube],
            capture_output=True, text=True)
    status = "ok" if r.returncode == 0 else "FAILED"
    print(f"{meta['namespace']}/{meta['name']}: {chart['chart']} {chart['version']} {status}", file=sys.stderr)
    if r.returncode:
        print(r.stderr, file=sys.stderr)
        failed = True
    else:
        print(r.stdout)
        print("---")

sys.exit(failed)
