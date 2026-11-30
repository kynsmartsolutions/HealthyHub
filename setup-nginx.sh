#!/usr/bin/env bash
set -e

# Ensure running with root / sudo
if [ "$EUID" -ne 0 ]; then
  echo "❌ Error: Please run this script with sudo:"
  echo "   sudo bash $(realpath "$0")"
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONF_SRC="$SCRIPT_DIR/nginx-healthyhub.conf"
CONF_DEST="/etc/nginx/sites-available/healthyhub.conf"
CONF_LINK="/etc/nginx/sites-enabled/healthyhub.conf"

echo "=== 1. Installing HealthyHub Nginx Configuration ==="
if [ ! -f "$CONF_SRC" ]; then
  echo "Error: $CONF_SRC not found!"
  exit 1
fi

cp -f "$CONF_SRC" "$CONF_DEST"
ln -sf "$CONF_DEST" "$CONF_LINK"
echo "  ✓ Copied configuration to $CONF_DEST"
echo "  ✓ Created symlink at $CONF_LINK"

echo "=== 2. Testing Nginx Syntax ==="
nginx -t

echo "=== 3. Reloading Nginx ==="
systemctl reload nginx
echo "  ✓ Nginx reloaded successfully!"

echo ""
echo "=== 4. Test Local Domain Resolution ==="
curl -s -o /dev/null -w "HTTP Status: %{http_code}\n" -H "Host: healthyhub.gotitnew.site" http://127.0.0.1/

echo ""
echo "=========================================================="
echo "🎉 HealthyHub is now live at: http://healthyhub.gotitnew.site"
echo "=========================================================="
echo ""
echo "Optional: To enable HTTPS (SSL) with Let's Encrypt, run:"
echo "  sudo certbot --nginx -d healthyhub.gotitnew.site"
echo ""
