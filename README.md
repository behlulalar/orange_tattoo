## Local çalışma (macOS)

### 1) Backend (Flask)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

`.env` içinde en az şu alanları doldur:
- `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_USER`, `DATABASE_PASSWORD`, `DATABASE_NAME=tattoo_db`
- WhatsApp için `WAPIO_*` değerleri (lokalde test etmek istemezsen boş kalabilir)

Backend’i çalıştır:

```bash
cd backend
source .venv/bin/activate
python3 app.py
```

Backend default: `http://127.0.0.1:3000`

### 2) PostgreSQL DB hazırlığı

Yeni boş DB oluştur:

```bash
createdb tattoo_db
```

Sıfırdan kurulum için önce bootstrap şemayı çalıştır:

```bash
cd backend
psql -d tattoo_db -f migrations/bootstrap_tattoo_db.sql
```

Not: `tattoo_revamp_v1.sql` ve `rename_staff_to_artists.sql` dosyaları “mevcut eski şema üstüne dönüşüm” içindir; boş DB’de çalıştırılmaz.

### 3) Frontend (statik)

```bash
cd frontend
python3 -m http.server 8000
```

Arayüzler:
- Müşteri: `http://127.0.0.1:8000/index.html`
- Slot seçimi: `http://127.0.0.1:8000/slot-select.html?token=...`
- Admin: `http://127.0.0.1:8000/sp-admin-x7k.html`

Not: Frontend JS lokalde backend’i otomatik `http://127.0.0.1:3000` olarak kullanır. İstersen override etmek için:

```js
localStorage.setItem('API_BASE_URL', 'http://127.0.0.1:3000');
```

### 4) Sistem durumunu kontrol (health)

```bash
curl http://127.0.0.1:3000/api/health
curl http://127.0.0.1:3000/api/health/wapio
```

### Production deployment

Sunucuya çakışmasız kurulum için `DEPLOY_SERVER_GUIDE.md` dosyasını takip et.

