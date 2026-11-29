## Sunucuya Çakışmasız Deployment (Ubuntu + Nginx + Systemd)

Bu rehber, aynı sunucuda başka sistemler varken güvenli deployment içindir.

### 1) Sunucuya bağlan

```bash
ssh root@45.141.150.48
```

### 2) Çakışma ön kontrolü

```bash
# Dinleyen portlar
ss -tulpn

# Nginx siteleri
ls -la /etc/nginx/sites-enabled
nginx -t
```

Notlar:
- Bu proje backend için **unix socket** kullanır (`/run/tattoo-randevu.sock`), yani port çakışması yaşamaz.
- Nginx tarafında çakışma olmaması için **farklı server_name** kullanın.
- Bu rehberde domain: `tattoo.behlulalar.online`

### 3) Sistem kullanıcısı ve dizinler

```bash
adduser --system --group --home /opt/tattoo-randevu tattooapp
mkdir -p /opt/tattoo-randevu
chown -R tattooapp:www-data /opt/tattoo-randevu
```

### 4) Kodları sunucuya kopyala

Önce `backend/.env` içinde `DATABASE_PASSWORD` ve gerekirse `DATABASE_HOST` değerlerini sunucuya göre doldur.

Yerel makineden (önerilen):

```bash
chmod +x deploy/rsync-to-server.sh
./deploy/rsync-to-server.sh
```

Manuel rsync (**mutlaka `venv/` hariç tut** — aksi halde sunucudaki Gunicorn silinir):

```bash
rsync -avz --delete "/Users/muhammedbehlulalar/Desktop/Dövme_Randevu_Sistemi/" root@45.141.150.48:/opt/tattoo-randevu/ \
  --exclude 'venv/' --exclude 'backend/.venv' --exclude 'backend/backups' --exclude 'backend/.env.local' --exclude 'backend/*.log'
```

Rsync sonrası sunucuda venv yoksa:

```bash
bash /opt/tattoo-randevu/deploy/setup-server-venv.sh
systemctl restart tattoo-randevu-backend
```

### 5) Backend bağımlılıkları ve venv

Sunucuda:

```bash
apt update
apt install -y python3 python3-venv python3-pip nginx postgresql-client

python3 -m venv /opt/tattoo-randevu/venv
/opt/tattoo-randevu/venv/bin/pip install --upgrade pip
/opt/tattoo-randevu/venv/bin/pip install -r /opt/tattoo-randevu/backend/requirements.txt
/opt/tattoo-randevu/venv/bin/pip install gunicorn
```

### 6) .env oluştur

```bash
cp /opt/tattoo-randevu/backend/.env.example /opt/tattoo-randevu/backend/.env
nano /opt/tattoo-randevu/backend/.env
```

Mutlaka doldur:
- `DATABASE_*`
- `JWT_SECRET`
- `RANDEVU_URL=https://tattoo.behlulalar.online`
- `FRONTEND_ORIGIN=https://tattoo.behlulalar.online`
- `CORS_ALLOWED_ORIGINS=https://tattoo.behlulalar.online`
- gerekiyorsa `WAPIO_*`

Hızlı başlangıç için istersen:

```bash
cp /opt/tattoo-randevu/backend/.env.server.example /opt/tattoo-randevu/backend/.env
nano /opt/tattoo-randevu/backend/.env
```

### 7) Fiyat kolon migration'ı (önemli)

Kod yeni akışta `slot_offers.price` ve `appointments.price` bekler.

```bash
psql -h <DB_HOST> -U <DB_USER> -d <DB_NAME> -f /opt/tattoo-randevu/backend/migrations/add_price_columns_for_tattoo_flow.sql
```

### 8) Systemd service kur

```bash
cp /opt/tattoo-randevu/backend/tattoo-randevu-backend.service.example /etc/systemd/system/tattoo-randevu-backend.service
nano /etc/systemd/system/tattoo-randevu-backend.service
```

Kontrol et:
- `WorkingDirectory=/opt/tattoo-randevu/backend`
- `EnvironmentFile=/opt/tattoo-randevu/backend/.env`
- `User=tattooapp`
- `Environment="GUNICORN_BIND=unix:/run/tattoo-randevu.sock"`

Sonra:

```bash
systemctl daemon-reload
systemctl enable tattoo-randevu-backend
systemctl start tattoo-randevu-backend
systemctl status tattoo-randevu-backend --no-pager
```

### 9) Nginx site kur (çakışmasız)

```bash
cp /opt/tattoo-randevu/deploy/nginx-tattoo-randevu.conf.example /etc/nginx/sites-available/tattoo-randevu.conf
nano /etc/nginx/sites-available/tattoo-randevu.conf
```

Değiştir:
- `server_name tattoo.behlulalar.online;`

Aktifleştir:

```bash
ln -s /etc/nginx/sites-available/tattoo-randevu.conf /etc/nginx/sites-enabled/tattoo-randevu.conf
nginx -t
systemctl reload nginx
```

### 10) Son kontroller

```bash
curl -I http://tattoo.behlulalar.online/
curl http://tattoo.behlulalar.online/api/health
journalctl -u tattoo-randevu-backend -n 100 --no-pager
```

`api/health` çıktısında `"database":{"connected":true}` olmalı. `connected:false` ve `SSL connection has been closed` görürsen:

```bash
# .env içinde (uzak/managed PostgreSQL için)
DATABASE_SSLMODE=require
DB_POOL_MIN_CONN=2
DB_POOL_MAX_CONN=20

systemctl restart tattoo-randevu-backend
grep register_customer /opt/tattoo-randevu/backend/app.log | tail -20
```

Eski berber şemasından kalan DB'de müşteri kaydı için migration:

```bash
psql -h <DB_HOST> -U <DB_USER> -d <DB_NAME> -f /opt/tattoo-randevu/backend/migrations/tattoo_revamp_v1.sql
```

---

## Güncelleme akışı (deploy sonrası)

1. `./deploy/rsync-to-server.sh` ile gönder (veya rsync)
2. `chown -R tattooapp:www-data /opt/tattoo-randevu`
3. Gerekirse migration çalıştır
4. `systemctl restart tattoo-randevu-backend`
5. `nginx -t && systemctl reload nginx`
6. `curl -s http://tattoo.behlulalar.online/api/health` → `"connected":true`

## Lokal geliştirmeye geri dönüş

```bash
cp backend/.env.local backend/.env
```
