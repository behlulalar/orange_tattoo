#!/usr/bin/env bash
# Sunucuda: bash /opt/tattoo-randevu/deploy/verify-domains-on-server.sh

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

ok()   { echo -e "${GREEN}OK${NC}  $*"; }
fail() { echo -e "${RED}HATA${NC} $*"; ERR=1; }
warn() { echo -e "${YELLOW}UYARI${NC} $*"; }

ERR=0

echo "=== Nginx server_name (çakışma kontrolü) ==="
for domain in tattoo.behlulalar.online tattoo.roof.behlulalar.online; do
  hits=$(grep -rl "server_name.*${domain}" /etc/nginx/sites-enabled/ 2>/dev/null || true)
  count=$(echo "$hits" | grep -c . || true)
  if [[ "$count" -eq 1 ]]; then
    ok "$domain → $(basename "$hits")"
  elif [[ "$count" -eq 0 ]]; then
    fail "$domain hiçbir enabled config'te yok"
  else
    fail "$domain birden fazla config'te: $hits"
  fi
done

echo ""
echo "=== roof-tattoo.conf tattoo.behlulalar.online içermemeli ==="
if grep -q "tattoo.behlulalar.online" /etc/nginx/sites-available/roof-tattoo.conf 2>/dev/null; then
  fail "roof-tattoo.conf içinde tattoo.behlulalar.online var — SİLİN"
else
  ok "roof-tattoo.conf temiz"
fi

echo ""
echo "=== Frontend dosyaları (disk) ==="
MANUS=$(grep -o '<title>[^<]*</title>' /opt/tattoo-randevu/frontend/index.html 2>/dev/null || echo "YOK")
ROOF=$(grep -o '<title>[^<]*</title>' /opt/roof_tattoo/frontend/index.html 2>/dev/null || echo "YOK")
echo "  /opt/tattoo-randevu  → $MANUS"
echo "  /opt/roof_tattoo      → $ROOF"
[[ "$MANUS" == *"Orange Tattoo Gallery"* ]] && ok "tattoo-randevu frontend doğru" || fail "tattoo-randevu frontend yanlış: $MANUS"
[[ "$ROOF" == *"Roof"* ]] && ok "roof_tattoo frontend doğru" || fail "roof_tattoo frontend yanlış: $ROOF"

echo ""
echo "=== HTTPS yanıt (SNI ile) ==="
T1=$(curl -s --resolve tattoo.behlulalar.online:443:127.0.0.1 https://tattoo.behlulalar.online/ -k | grep -o '<title>[^<]*</title>' || true)
T2=$(curl -s --resolve tattoo.roof.behlulalar.online:443:127.0.0.1 https://tattoo.roof.behlulalar.online/ -k | grep -o '<title>[^<]*</title>' || true)
echo "  tattoo.behlulalar.online      → ${T1:-YOK}"
echo "  tattoo.roof.behlulalar.online   → ${T2:-YOK}"
[[ "$T1" == *"Orange Tattoo Gallery"* ]] && ok "tattoo.behlulalar.online nginx doğru" || fail "tattoo.behlulalar.online nginx yanlış: $T1"
[[ "$T2" == *"Roof"* ]] && ok "tattoo.roof nginx doğru" || fail "tattoo.roof nginx yanlış: $T2"

echo ""
echo "=== API health ==="
H1=$(curl -s --resolve tattoo.behlulalar.online:443:127.0.0.1 https://tattoo.behlulalar.online/api/health -k || true)
H2=$(curl -s --resolve tattoo.roof.behlulalar.online:443:127.0.0.1 https://tattoo.roof.behlulalar.online/api/health -k || true)
echo "  Manus API: ${H1:-502/boş}"
echo "  Roof API:  ${H2:-502/boş}"
echo "$H1" | grep -q '"connected"' && ok "Manus API OK" || fail "Manus API 502 veya hata"
echo "$H2" | grep -q '"connected"' && ok "Roof API OK" || fail "Roof API 502 veya hata"

echo ""
echo "=== Backend servisleri ==="
systemctl is-active tattoo-randevu-backend >/dev/null 2>&1 && ok "tattoo-randevu-backend çalışıyor" || fail "tattoo-randevu-backend çalışmıyor"
systemctl is-active roof-tattoo-backend >/dev/null 2>&1 && ok "roof-tattoo-backend çalışıyor" || fail "roof-tattoo-backend çalışmıyor"

echo ""
if [[ "$ERR" -eq 0 ]]; then
  echo -e "${GREEN}Tüm kontroller geçti.${NC}"
else
  echo -e "${RED}Sorun var — server-fix-all-domains.sh çalıştırın.${NC}"
  exit 1
fi
