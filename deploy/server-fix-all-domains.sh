#!/usr/bin/env bash
# Sunucuda root olarak TEK SEFERDE çalıştır:
#   bash /opt/tattoo-randevu/deploy/server-fix-all-domains.sh
#
# Yapar: nginx config sıfırlama, domain çakışması temizliği,
#        backend restart, socket/health doğrulama.

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

ok()   { echo -e "${GREEN}OK${NC}  $*"; }
fail() { echo -e "${RED}HATA${NC} $*"; exit 1; }
warn() { echo -e "${YELLOW}UYARI${NC} $*"; }

MANUS_DOMAIN="tattoo.behlulalar.online"
ROOF_DOMAIN="tattoo.roof.behlulalar.online"
MANUS_DIR="/opt/tattoo-randevu"
ROOF_DIR="/opt/roof_tattoo"
MANUS_SOCKET="/run/tattoo-randevu/gunicorn.sock"
ROOF_SOCKET="/opt/roof_tattoo/run/gunicorn.sock"
MANUS_SERVICE="tattoo-randevu-backend"
ROOF_SERVICE="roof-tattoo-backend"
MANUS_USER="tattooapp"
ROOF_USER="roofapp"

[[ $EUID -eq 0 ]] || fail "root olarak çalıştırın"

echo "=== 1) Nginx config yazılıyor (domain ayrımı) ==="

write_manus_nginx() {
  if [[ -f "/etc/letsencrypt/live/${MANUS_DOMAIN}/fullchain.pem" ]]; then
    cat > /etc/nginx/sites-available/tattoo-randevu.conf <<EOF
# MANUS — ${MANUS_DOMAIN} ONLY
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name ${MANUS_DOMAIN};

    ssl_certificate /etc/letsencrypt/live/${MANUS_DOMAIN}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${MANUS_DOMAIN}/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    root ${MANUS_DIR}/frontend;
    index index.html;

    location / {
        try_files \$uri \$uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://unix:${MANUS_SOCKET}:;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120;
    }
}

server {
    listen 80;
    listen [::]:80;
    server_name ${MANUS_DOMAIN};
    return 301 https://\$host\$request_uri;
}
EOF
  else
    warn "Manus SSL yok — HTTP modunda yazıldı; sonra: certbot --nginx -d ${MANUS_DOMAIN}"
    cat > /etc/nginx/sites-available/tattoo-randevu.conf <<EOF
# MANUS — ${MANUS_DOMAIN} ONLY (HTTP)
server {
    listen 80;
    listen [::]:80;
    server_name ${MANUS_DOMAIN};

    root ${MANUS_DIR}/frontend;
    index index.html;

    location / {
        try_files \$uri \$uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://unix:${MANUS_SOCKET}:;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120;
    }
}
EOF
  fi
}

write_roof_nginx() {
  if [[ -f "/etc/letsencrypt/live/${ROOF_DOMAIN}/fullchain.pem" ]]; then
    cat > /etc/nginx/sites-available/roof-tattoo.conf <<EOF
# ROOF — ${ROOF_DOMAIN} ONLY
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name ${ROOF_DOMAIN};

    ssl_certificate /etc/letsencrypt/live/${ROOF_DOMAIN}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${ROOF_DOMAIN}/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    root ${ROOF_DIR}/frontend;
    index index.html;

    location / {
        try_files \$uri \$uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://unix:${ROOF_SOCKET}:;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120;
    }
}

server {
    listen 80;
    listen [::]:80;
    server_name ${ROOF_DOMAIN};
    return 301 https://\$host\$request_uri;
}
EOF
  else
    warn "Roof SSL yok — HTTP modunda yazıldı"
    cat > /etc/nginx/sites-available/roof-tattoo.conf <<EOF
# ROOF — ${ROOF_DOMAIN} ONLY (HTTP)
server {
    listen 80;
    listen [::]:80;
    server_name ${ROOF_DOMAIN};

    root ${ROOF_DIR}/frontend;
    index index.html;

    location / {
        try_files \$uri \$uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://unix:${ROOF_SOCKET}:;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120;
    }
}
EOF
  fi
}

write_manus_nginx
write_roof_nginx

ln -sf /etc/nginx/sites-available/tattoo-randevu.conf /etc/nginx/sites-enabled/tattoo-randevu.conf
ln -sf /etc/nginx/sites-available/roof-tattoo.conf /etc/nginx/sites-enabled/roof-tattoo.conf

# Çakışma kontrolü
if grep -q "${MANUS_DOMAIN}" /etc/nginx/sites-available/roof-tattoo.conf; then
  fail "roof-tattoo.conf hâlâ ${MANUS_DOMAIN} içeriyor!"
fi
if grep -q "${ROOF_DOMAIN}" /etc/nginx/sites-available/tattoo-randevu.conf; then
  fail "tattoo-randevu.conf hâlâ ${ROOF_DOMAIN} içeriyor!"
fi
ok "Nginx config ayrıldı"

echo ""
echo "=== 2) Backend izinleri & socket dizinleri ==="

id "$MANUS_USER" &>/dev/null || useradd --system --home "$MANUS_DIR" --shell /usr/sbin/nologin "$MANUS_USER"
id "$ROOF_USER" &>/dev/null || useradd --system --home "$ROOF_DIR" --shell /usr/sbin/nologin "$ROOF_USER"

mkdir -p /run/tattoo-randevu "${ROOF_DIR}/run"
chown "$MANUS_USER":www-data /run/tattoo-randevu
chmod 750 /run/tattoo-randevu
chown "$ROOF_USER":www-data "${ROOF_DIR}/run"
chmod 750 "${ROOF_DIR}/run"

chown -R "$MANUS_USER":www-data "$MANUS_DIR"
chown -R "$ROOF_USER":www-data "$ROOF_DIR"

for dir in "$MANUS_DIR" "$ROOF_DIR"; do
  if [[ -f "$dir/deploy/setup-server-venv.sh" ]]; then
    bash "$dir/deploy/setup-server-venv.sh" || warn "venv kurulumu atlandı: $dir"
  fi
done

echo ""
echo "=== 3) Systemd servisleri ==="

if [[ -f "${MANUS_DIR}/backend/tattoo-randevu-backend.service.example" ]]; then
  cp "${MANUS_DIR}/backend/tattoo-randevu-backend.service.example" \
     "/etc/systemd/system/${MANUS_SERVICE}.service"
fi

if [[ -f "${ROOF_DIR}/backend/tattoo-randevu-backend.service.example" ]]; then
  cp "${ROOF_DIR}/backend/tattoo-randevu-backend.service.example" \
     "/etc/systemd/system/${ROOF_SERVICE}.service"
fi

systemctl daemon-reload
systemctl enable "$MANUS_SERVICE" "$ROOF_SERVICE" 2>/dev/null || true
systemctl restart "$MANUS_SERVICE" || warn "${MANUS_SERVICE} başlatılamadı"
systemctl restart "$ROOF_SERVICE" || warn "${ROOF_SERVICE} başlatılamadı"
sleep 3

echo ""
echo "=== 4) Nginx reload ==="
nginx -t
systemctl reload nginx
ok "Nginx reload"

echo ""
echo "=== 5) Doğrulama ==="

MANUS_TITLE=$(grep -o '<title>[^<]*</title>' "${MANUS_DIR}/frontend/index.html" 2>/dev/null || echo YOK)
ROOF_TITLE=$(grep -o '<title>[^<]*</title>' "${ROOF_DIR}/frontend/index.html" 2>/dev/null || echo YOK)
echo "Disk: ${MANUS_TITLE} | ${ROOF_TITLE}"
[[ "$MANUS_TITLE" == *"Orange Tattoo Gallery"* ]] && ok "Manus frontend disk OK" || fail "Manus frontend yanlış: $MANUS_TITLE"
[[ "$ROOF_TITLE" == *"Roof"* ]] && ok "Roof frontend disk OK" || fail "Roof frontend yanlış: $ROOF_TITLE"

ls -la "$MANUS_SOCKET" 2>/dev/null && ok "Manus socket var" || warn "Manus socket yok: $MANUS_SOCKET"
ls -la "$ROOF_SOCKET" 2>/dev/null && ok "Roof socket var" || warn "Roof socket yok: $ROOF_SOCKET"

curl -sf --unix-socket "$MANUS_SOCKET" "http://localhost/api/health" >/dev/null 2>&1 \
  && ok "Manus API health (socket)" || warn "Manus API socket yanıt vermiyor"
curl -sf --unix-socket "$ROOF_SOCKET" "http://localhost/api/health" >/dev/null 2>&1 \
  && ok "Roof API health (socket)" || warn "Roof API socket yanıt vermiyor"

T1=$(curl -s --resolve "${MANUS_DOMAIN}:443:127.0.0.1" "https://${MANUS_DOMAIN}/" -k | grep -o '<title>[^<]*</title>' || true)
T2=$(curl -s --resolve "${ROOF_DOMAIN}:443:127.0.0.1" "https://${ROOF_DOMAIN}/" -k | grep -o '<title>[^<]*</title>' || true)
echo "HTTPS: ${T1:-YOK} | ${T2:-YOK}"
[[ "$T1" == *"Orange Tattoo Gallery"* ]] && ok "${MANUS_DOMAIN} nginx OK" || warn "${MANUS_DOMAIN} nginx: $T1"
[[ "$T2" == *"Roof"* ]] && ok "${ROOF_DOMAIN} nginx OK" || warn "${ROOF_DOMAIN} nginx: $T2"

echo ""
echo -e "${GREEN}Bitti.${NC} Hâlâ sorun varsa:"
echo "  journalctl -u ${MANUS_SERVICE} -n 40 --no-pager"
echo "  journalctl -u ${ROOF_SERVICE} -n 40 --no-pager"
