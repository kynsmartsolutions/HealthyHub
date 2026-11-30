#!/usr/bin/env bash
# ==============================================================================
# HealthyHub — 1-Command Pull & Auto-Update Script
# ==============================================================================
# Pulls latest changes from GitHub, installs new packages if needed,
# rebuilds the production application, and updates both local and live servers.
# ==============================================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "========================================================"
echo "🚀 HealthyHub Update Started: $(date '+%Y-%m-%d %H:%M:%S')"
echo "========================================================"

# 1. Fetch and pull latest changes from GitHub
echo ""
echo "📥 1. Pulling latest code from GitHub (origin/main)..."
CURRENT_HASH=$(git rev-parse HEAD 2>/dev/null || echo "initial")
git pull origin main
NEW_HASH=$(git rev-parse HEAD)

if [ "$CURRENT_HASH" = "$NEW_HASH" ]; then
    echo "   ✓ Local code is already at latest commit ($NEW_HASH)."
else
    echo "   ✓ Successfully pulled new commits: $CURRENT_HASH -> $NEW_HASH"
fi

# 2. Check if dependencies changed
echo ""
echo "📦 2. Checking dependencies..."
if git diff --name-only "$CURRENT_HASH" "$NEW_HASH" 2>/dev/null | grep -E 'package.json|package-lock.json' > /dev/null; then
    echo "   ⚡ Dependency changes detected. Running npm install..."
    npm install
else
    echo "   ✓ Dependencies up to date. Skipping npm install."
fi

# 3. Build production bundle
echo ""
echo "⚙️  3. Building production bundle (npm run build)..."
npm run build
echo "   ✓ Build completed successfully (dist/ updated)."

# 4. Restart local PM2 process if active
echo ""
echo "🔄 4. Checking local PM2 process..."
if command -v pm2 > /dev/null 2>&1; then
    if pm2 list | grep -q "healthyhub"; then
        pm2 restart healthyhub > /dev/null 2>&1
        echo "   ✓ Local PM2 process [healthyhub] restarted."
    fi
fi

# 5. Sync to Live Server (192.168.1.123)
echo ""
echo "🌐 5. Syncing to Live Server (192.168.1.123)..."
if ssh -o ConnectTimeout=3 Kyn-Server-Local "echo ok" > /dev/null 2>&1; then
    rsync -avz --delete \
        "$SCRIPT_DIR/dist/" \
        Kyn-Server-Local:/home/digital-kuppam/HealthyHub/dist/ > /dev/null
    
    ssh Kyn-Server-Local "export PATH=/home/digital-kuppam/.nvm/versions/node/v25.9.0/bin:\$PATH; pm2 restart healthyhub > /dev/null 2>&1"
    echo "   ✓ Successfully synced dist/ to 192.168.1.123 and restarted PM2."
else
    echo "   ⚠️  Could not reach 192.168.1.123 over SSH. Skipping remote sync."
fi

# 6. Verify health
echo ""
echo "🩺 6. Verifying live health..."
STATUS_LOCAL=$(curl -s -o /dev/null -w "%{http_code}" -m 3 http://127.0.0.1:4173/ || echo "down")
STATUS_SERVER=$(curl -s -o /dev/null -w "%{http_code}" -m 3 http://192.168.1.123:8085/ || echo "down")

echo "   - Local (port 4173):    HTTP $STATUS_LOCAL"
echo "   - Server (port 8085):   HTTP $STATUS_SERVER"

echo ""
echo "========================================================"
echo "🎉 Update Complete! Site is live:"
echo "   👉 https://healthyhub.gotitnew.site"
echo "   👉 http://192.168.1.123:8085"
echo "========================================================"
