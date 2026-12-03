#!/usr/bin/env bash
# Sets up or updates the app on an Ubuntu 24.04 VM (A11). Safe to run again; it never
# overwrites /opt/cropapp/.env. Run on the VM from a copy of the repo (README "Deploy"):
#   sudo bash deploy/setup.sh <vm-public-ip>
set -euo pipefail

ip=${1:-}
if [[ ! $ip =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]]; then
  echo "Usage: sudo bash deploy/setup.sh <vm-public-ip>" >&2
  exit 1
fi
if [[ $EUID -ne 0 ]]; then
  echo "Run with sudo." >&2
  exit 1
fi

# Two names for this VM: some networks refuse to look up one of them.
domain="$ip.sslip.io, $ip.nip.io"
src=$(cd "$(dirname "$0")/.." && pwd)
app=/opt/cropapp
caddy_version=2.11.9
caddy_repo=https://dl.cloudsmith.io/public/caddy/stable

# Check the copy is complete before changing anything.
if [[ $src == "$app" ]]; then
  echo "Run this from a copy of the repo, not from $app." >&2
  exit 1
fi
for file in backend/app.py backend/requirements.txt ml/diagnose.py ml/leaf_gate.py ml/models/crop_model.onnx \
    ml/models/labels.json env.example deploy/cropapp.service deploy/Caddyfile deploy/verify-db.sh; do
  [[ -f $src/$file ]] || { echo "Missing in the copy: $file" >&2; exit 1; }
done

export DEBIAN_FRONTEND=noninteractive
# A new VM may still be running its own updates: wait for the apt lock. A package upgrade keeps
# the Caddyfile on disk instead of stopping to ask.
apt_get() { apt-get -o DPkg::Lock::Timeout=600 -o Dpkg::Options::=--force-confold -y "$@"; }

apt_get update
apt_get install ca-certificates curl gnupg iptables-persistent python3-venv

# Oracle's Ubuntu images reject everything but SSH. The VCN security list needs 80 and 443 too.
for port in 80 443; do
  iptables -C INPUT -p tcp --dport "$port" -j ACCEPT 2>/dev/null ||
    iptables -I INPUT -p tcp --dport "$port" -j ACCEPT
done
netfilter-persistent save

curl -fsSL "$caddy_repo/gpg.key" |
  gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
chmod 644 /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -fsSL "$caddy_repo/debian.deb.txt" -o /etc/apt/sources.list.d/caddy-stable.list
chmod 644 /etc/apt/sources.list.d/caddy-stable.list
apt_get update
apt_get install "caddy=$caddy_version"

# The code belongs to root; the service user can only read it.
umask 022
id cropapp &>/dev/null || useradd --system --home-dir "$app" --shell /usr/sbin/nologin cropapp
rm -rf "$app/backend" "$app/ml"
install -d "$app" "$app/ml" "$app/frontend"
cp -r "$src/backend" "$app/"
cp -r "$src/ml/diagnose.py" "$src/ml/leaf_gate.py" "$src/ml/models" "$app/ml/"

# The built screens, or a test page until there are some.
if [[ -d $src/frontend/dist ]]; then
  rm -rf "$app/frontend/dist"
  cp -r "$src/frontend/dist" "$app/frontend/"
elif [[ ! -f $app/frontend/dist/index.html ]]; then
  install -d "$app/frontend/dist"
  cat >"$app/frontend/dist/index.html" <<'HTML'
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>MDX-ORACLE test page</title>
<h1>MDX-ORACLE</h1>
<p>The server works. The app's screens are not deployed yet.</p>
</html>
HTML
fi
# A copy made with a strict umask would be unreadable to the service user.
chmod -R a+rX "$app/backend" "$app/ml" "$app/frontend"

[[ -x $app/.venv/bin/pip ]] || python3 -m venv "$app/.venv"
"$app/.venv/bin/pip" install --quiet -r "$app/backend/requirements.txt"

# Install the non-secret, read-only post-deploy database verification command.
install -d "$app/bin"
install -m 755 "$src/deploy/verify-db.sh" "$app/bin/verify-db.sh"

# The checked-in template is for local development. A deployed VM must fail closed:
# never start the service in fixture/mock mode, and keep credentials only on this VM.
[[ -f $app/.env ]] || cp "$src/env.example" "$app/.env"
if grep -q '^APP_ENV=' "$app/.env"; then
  sed -i 's/^APP_ENV=.*/APP_ENV=production/' "$app/.env"
else
  printf '\nAPP_ENV=production\n' >> "$app/.env"
fi
chown root:cropapp "$app/.env"
chmod 640 "$app/.env"

install -m 644 "$src/deploy/cropapp.service" /etc/systemd/system/cropapp.service
systemctl daemon-reload

has_env_value() {
  grep -Eq "^$1=[^[:space:]]" "$app/.env"
}
database_configured=false
if has_env_value DB_USER && has_env_value DB_PASSWORD && has_env_value DB_DSN; then
  systemctl enable cropapp
  systemctl restart cropapp
  database_configured=true
else
  # A failed/missing database configuration must not expose fixture advice on the VM.
  systemctl disable --now cropapp >/dev/null 2>&1 || true
  echo "Backend installed but not started: set DB_USER, DB_PASSWORD and DB_DSN in /opt/cropapp/.env." >&2
  echo "Then run: sudo systemctl enable --now cropapp" >&2
fi

new_caddyfile=$(mktemp)
sed "s/__DOMAIN__/$domain/" "$src/deploy/Caddyfile" >"$new_caddyfile"
caddy validate --config "$new_caddyfile" --adapter caddyfile
install -m 644 "$new_caddyfile" /etc/caddy/Caddyfile
rm "$new_caddyfile"
systemctl enable caddy
systemctl reload-or-restart caddy

if [[ $database_configured == true ]]; then
  for _ in $(seq 30); do
    curl -fsS -o /dev/null http://127.0.0.1:8000/ 2>/dev/null && break
    sleep 1
  done
  if ! curl -fsS -o /dev/null http://127.0.0.1:8000/; then
    journalctl -u cropapp -n 30 --no-pager >&2
    exit 1
  fi
  if ! "$app/bin/verify-db.sh"; then
    echo "The app started but the live database check failed; inspect the access list and VM-only .env." >&2
    journalctl -u cropapp -n 30 --no-pager >&2
    exit 1
  fi
  echo "The app and cropdb are responding. From another machine, check: curl -I https://$ip.sslip.io (or $ip.nip.io)"
else
  echo "Caddy is ready; the backend stays disabled until production database settings are supplied."
fi
