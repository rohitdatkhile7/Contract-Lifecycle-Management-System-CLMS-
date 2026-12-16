#!/usr/bin/env bash
set -euo pipefail

# Oracle Cloud Always Free Ubuntu (ARM64 Ampere A1 / x86_64) Bootstrap Script
# Run as root or with sudo: sudo bash setup-oracle-vm.sh

echo "=== 1. Updating OS packages ==="
apt-get update -y && apt-get upgrade -y
apt-get install -y ca-certificates curl gnupg git ufw openssl

echo "=== 2. Installing Docker Engine & Compose Plugin ==="
if ! command -v docker >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg
  echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
    $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | tee /etc/apt/sources.list.d/docker.list > /dev/null
  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  systemctl enable --now docker
fi

if [ -n "${SUDO_USER:-}" ]; then
  usermod -aG docker "$SUDO_USER" || true
fi

echo "=== 3. Opening Ports 22, 80, 443 in Ubuntu Firewall & iptables ==="
# Note: Oracle Ubuntu images enforce restrictive default iptables rules in addition to OCI Security Lists.
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# Insert explicit ACCEPT rules for 80/443 before any REJECT rules in Oracle's iptables INPUT chain
for PORT in 80 443; do
  if ! iptables -C INPUT -p tcp --dport "$PORT" -j ACCEPT 2>/dev/null; then
    iptables -I INPUT 6 -m state --state NEW -p tcp --dport "$PORT" -j ACCEPT || true
  fi
done
if command -v netfilter-persistent >/dev/null 2>&1; then
  netfilter-persistent save || true
fi

echo "=== 4. Creating backup directory ==="
mkdir -p /opt/clms-backups

echo "=== Oracle VM Setup Complete ==="
echo "Next steps:"
echo "  1. Ensure OCI VCN Security List allows Ingress TCP 80 and 443 from 0.0.0.0/0"
echo "  2. Clone repo to /opt/clms"
echo "  3. Copy deploy/oracle/.env.prod.example to deploy/oracle/.env and fill secrets"
echo "  4. Run: docker compose --env-file deploy/oracle/.env -f deploy/oracle/docker-compose.prod.yml up -d --build"
