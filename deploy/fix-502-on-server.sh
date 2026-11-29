#!/usr/bin/env bash
# Sunucuda çalıştır (SSH ile bağlandıktan sonra):
#   bash /opt/tattoo-randevu/deploy/fix-502-on-server.sh
set -euo pipefail

SERVICE=tattoo-randevu-backend
APP_DIR=/opt/tattoo-randevu
ENV_FILE="$APP_DIR/backend/.env"
GUNICORN="$APP_DIR/venv/bin/gunicorn"

echo "=== 1) .env SSL kontrolü ==="
if grep -q '^DATABASE_SSLMODE=require' "$ENV_FILE" 2>/dev/null; then
  echo "DATABASE_SSLMODE satırı kaldırılıyor (yerel PostgreSQL)..."
  sed -i '/^DATABASE_SSLMODE=/d' "$ENV_FILE"
fi

echo "=== 2) Python venv / gunicorn ==="
if [[ ! -x "$GUNICORN" ]]; then
  echo "gunicorn yok — venv kuruluyor..."
  bash "$APP_DIR/deploy/setup-server-venv.sh"
else
  echo "gunicorn mevcut: $GUNICORN"
fi

echo "=== 3) İzinler ==="
chown -R tattooapp:www-data "$APP_DIR"
chmod 640 "$ENV_FILE"
chown tattooapp:www-data "$ENV_FILE"

echo "=== 4) Servis yeniden başlat ==="
systemctl daemon-reload
systemctl restart "$SERVICE"
sleep 2
systemctl status "$SERVICE" --no-pager || true

echo "=== 5) Socket ==="
ls -la /run/tattoo-randevu/gunicorn.sock 2>&1 || echo "Socket yok — loglara bakın"

echo "=== 6) Health ==="
curl -s --unix-socket /run/tattoo-randevu/gunicorn.sock "http://localhost/api/health" 2>/dev/null || \
  curl -s "http://127.0.0.1/api/health" -H "Host: tattoo.behlulalar.online" || true

echo ""
echo "=== Son 15 log satırı ==="
journalctl -u "$SERVICE" -n 15 --no-pager
