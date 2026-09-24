#!/bin/sh
# =============================================================================
# scripts/deploy-production.sh — ship a release tag to the public droplet
# =============================================================================
# Runs INSIDE the Woodpecker deploy-production step (alpine + openssh), not on
# the droplet.  Logic lives here rather than in the YAML because Woodpecker
# expands ${VAR} in pipeline YAML at config time, before any shell sees it.
#
# Inputs (from the step environment):
#   DROPLET_SSH_KEY   private key for deploy@<droplet>
#   DROPLET_HOSTINFO  "ip|fqdn" — the ONLY place the target host is named, so
#                     moving to another droplet is a secret change + a CNAME
#   CI_COMMIT_TAG     the release being shipped (Woodpecker sets it on tags)
#
# The image is already in the registry — publish-image pushed it earlier in
# this same pipeline.
# =============================================================================
set -eu

TAG="${CI_COMMIT_TAG:-}"
[ -n "$TAG" ] || { echo "ERROR: no CI_COMMIT_TAG — production deploys from tags only"; exit 1; }

# Secrets pasted through a web UI can carry invisible CR/LF bytes that break
# ssh in three different ways depending on who reads the value first.  Strip
# them before cut ever runs.
HOSTINFO=$(printf '%s' "${DROPLET_HOSTINFO:-}" | tr -d '\r\n')
DROPLET_IP=$(printf '%s' "$HOSTINFO" | cut -d'|' -f1)
DROPLET_HOST=$(printf '%s' "$HOSTINFO" | cut -d'|' -f2)
if [ -z "$DROPLET_HOST" ] || [ -z "${DROPLET_SSH_KEY:-}" ]; then
  echo "ERROR: droplet secrets arrived empty (host=${#DROPLET_HOST} key=${#DROPLET_SSH_KEY})."
  echo "       Check droplet02_hostinfo / droplet02_ssh_key exist and allow the 'tag' event."
  exit 1
fi

mkdir -p ~/.ssh
printf '%s\n' "$DROPLET_SSH_KEY" > ~/.ssh/id_ed25519
chmod 600 ~/.ssh/id_ed25519
ssh-keyscan -H "$DROPLET_HOST" "$DROPLET_IP" >> ~/.ssh/known_hosts 2>/dev/null

REMOTE="deploy@$DROPLET_HOST"
DIR=/opt/projects/opensoladosis

echo "Shipping opensoladosis $TAG to $DROPLET_HOST"
ssh "$REMOTE" "mkdir -p $DIR"
scp compose.production.yml "$REMOTE:$DIR/compose.yml"
ssh "$REMOTE" "cd $DIR && printf 'IMAGE_TAG=%s\n' '$TAG' > .env && docker compose pull && docker compose up -d --remove-orphans"

# Prove it serves before calling it shipped: nginx answers on the loopback
# port Caddy will proxy to.  Up to ~30s for the container to settle.
i=0
until ssh "$REMOTE" "wget -qO- http://127.0.0.1:3050/ >/dev/null 2>&1 || curl -sf http://127.0.0.1:3050/ >/dev/null"; do
  i=$((i + 1))
  if [ "$i" -ge 10 ]; then
    echo "ERROR: opensoladosis $TAG is up but 127.0.0.1:3050 never answered"
    ssh "$REMOTE" "cd $DIR && docker compose ps && docker compose logs --tail 30"
    exit 1
  fi
  sleep 3
done
ssh "$REMOTE" "cd $DIR && docker compose ps && docker image prune -f >/dev/null"
echo "opensoladosis $TAG live on $DROPLET_HOST at 127.0.0.1:3050"
