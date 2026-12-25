ANSIBLE := cd ansible &&
export KUBECONFIG := $(HOME)/.kube/homelab.yaml

.PHONY: help tools key openwrt site reinstall bootstrap secrets validate ui-flux ui-longhorn ui-adguard

help: ## List targets
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-12s\033[0m %s\n", $$1, $$2}'

tools: ## Install pinned CLIs, Ansible collections and git hooks
	mise install
	$(ANSIBLE) ansible-galaxy install -r requirements.yml
	pre-commit install

key: ## Check the age key is loaded (from 1Password)
	@test -n "$$SOPS_AGE_KEY" || { echo 'Run: export SOPS_AGE_KEY="$$(op read op://Homelab/sops-age-key/password)"'; exit 1; }

openwrt: key ## Render router config into openwrt/
	$(ANSIBLE) ansible-playbook playbooks/openwrt.yml

site: key ## Build everything: nodes, K3s, Flux
	$(ANSIBLE) ansible-playbook playbooks/site.yml

preseed: ## Render bare-metal/preseed.cfg for a Ventoy USB (runner account from vars.yml)
	$(ANSIBLE) ansible-playbook playbooks/preseed.yml

reinstall: key ## WIPE + reinstall one node over SSH, no USB/screen (NODE=k3s-srv-01)
	@test -n "$(NODE)" || { echo 'Usage: make reinstall NODE=<inventory name>'; exit 1; }
	$(ANSIBLE) ansible-playbook playbooks/reinstall.yml -l $(NODE) -e confirm_wipe=$(NODE)

netbird: key ## Apply NetBird networks, policies and DNS with OpenTofu (CHECK=1 = plan only)
	$(ANSIBLE) ansible-playbook playbooks/netbird.yml $(if $(CHECK),--check --diff)

cloudflare: key ## Apply the Cloudflare Tunnel with OpenTofu + its token for cloudflared (CHECK=1 = plan only)
	$(ANSIBLE) ansible-playbook playbooks/cloudflare.yml $(if $(CHECK),--check --diff)

bootstrap: key ## Re-seed secrets + cluster-settings (after editing vars/secrets)
	$(ANSIBLE) ansible-playbook playbooks/bootstrap.yml

secrets: key ## Edit the encrypted Ansible secrets
	sops ansible/inventory/group_vars/all/secrets.sops.yml

validate: ## Validate manifests + rendered Helm charts like CI does
	./scripts/validate-manifests.sh

ui-flux: ## Flux web UI on http://localhost:9080
	kubectl -n flux-system port-forward svc/flux-operator 9080:9080

ui-longhorn: ## Longhorn UI on http://localhost:8080
	kubectl -n longhorn-system port-forward svc/longhorn-frontend 8080:80

ui-adguard: ## AdGuard on http://localhost:3000 (first-run wizard, before DNS works)
	kubectl -n adguard port-forward svc/adguard-http 3000:80
