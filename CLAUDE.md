# Orange Tattoo Gallery — Dövme Randevu Sistemi

## Çalışma kuralları (HER DEĞİŞİKLİKTEN SONRA UYGULANIR)

Kalıcı yetki: Kullanıcı aşağıdaki commit / push / PR / sunucu deploy adımlarını her değişiklikten sonra yapmamı açıkça istedi. Her seferinde tekrar onay sorma.

1. **Commit:** Her anlamlı değişiklikten sonra hemen commit at (küçük, odaklı commit'ler; mesaj Türkçe veya İngilizce, ne ve neden). Secret/`.env`/log/yedek dosyalarını asla commit'leme.
2. **GitHub'a push:** Commit'ten sonra her seferinde `origin`'e (`https://github.com/behlulalar/orange_tattoo.git`) push et.
3. **Branch çalışma biçimi:**
   - `main` üzerindeysek: commit → `git push origin main`.
   - Bir feature/fix branch'indeysek (kullanıcı bazı işlerde branch ile çalışıyor): commit → branch'i push et → yoksa PR aç → CI/live testlerin geçmesini bekle (`gh pr checks`) → CI yeşilken sunucuya gönder. PR'ı kendim **merge etmem**; merge kullanıcıda.
   - Hangi branch'te olduğumuza bakıp ona göre davran; branch'i sormadan değiştirme. `main`'deyken ve iş branch gerektirecek kadar büyükse önce branch aç.
4. **Sunucuya gönderme:** Push'tan sonra (branch'te CI geçtikten sonra) değişen dosyaları sunucuya gönder ve doğrula. GERÇEK canlı düzen (sunucudan doğrulandı, 2026-12-02):
   - Sunucu: `root@45.141.150.48` (SSH anahtarıyla, `-o BatchMode=yes`). Canlı domain: **`https://orange.behlulalar.online`**.
   - **Frontend** statik: nginx `root /opt/orange-tattoo/frontend`. Deploy: `rsync -az --exclude '.DS_Store' frontend/ root@45.141.150.48:/opt/orange-tattoo/frontend/` (`--delete` kullanma). Restart gerekmez. CSS/JS değişince `index.html` içindeki `?v=` sürümünü artır (cache).
   - **Backend** Docker: `/opt/orange-tattoo` içinde `docker-compose.yml` (servisler `backend` + `db` postgres:16), backend `127.0.0.1:18700→3000`, nginx `/api/`'yi oraya proxy'ler. Backend kodu `/opt/orange-tattoo/backend/` altında ve image'a build ediliyor; backend değişince dosyayı rsync et, sonra sunucuda `cd /opt/orange-tattoo && docker compose up -d --build backend`. `.env.app` ve `.env.db` sunucuda kalır, asla ezme/gönderme.
   - Doğrulama: `curl -s https://orange.behlulalar.online/api/health` ve değişen dosyanın canlıdan geldiğini curl ile kontrol et.
   - Aynı sunucuda başka projeler var (`aurora`, `behtech-*`, `sector7`, `evolution-api`): sadece `/opt/orange-tattoo` ve orange nginx/docker projesine dokun.
   - **ESKİ BİLGİ (kullanma):** `/opt/tattoo-randevu`, `tattoo-randevu-backend` systemd servisi, `tattoo.behlulalar.online` ve `deploy/rsync-to-server.sh` bu sunucuda YOK/geçersiz (script ayrıca yerel `.env`'i gönderip `--delete` yapıyor).
   - Yeni DB migration gerekiyorsa sunucuda otomatik çalıştırma; önce kullanıcıya söyle.
5. **Raporlama:** Sonunda kısaca: ne commit'lendi, hangi branch/PR, CI durumu, sunucuya ne gitti, health sonucu. Başarısız olan adımı saklama, açıkça yaz.

## Sistem özeti

Orange Tattoo Gallery için dövme randevu sistemi. Kod tabanı berber/kuaför randevu sisteminden evrildi; `barbers`/`staff` isimleri geriye dönük uyumluluk için duruyor, asıl tablo `artists`.

### Backend — `backend/app.py` (~7100 satır, tek dosya)
- Flask + PostgreSQL (psycopg2 havuzu), Gunicorn + unix socket (`/run/tattoo-randevu.sock`). Yerelde `python3 app.py` → `http://127.0.0.1:3000`.
- Auth: müşteri → WhatsApp kodu (Wapio); admin/dövmeci → telefon + şifre (bcrypt) + JWT/token (`admin_tokens` bellekte tutuluyor).
- Rate limit `memory://` (worker başına ayrı sayılır).
- APScheduler (tek process: file lock + PostgreSQL advisory lock 123456): randevu hatırlatma (5 dk), krem bakım hatırlatması (5 dk), temizlik işleri, 00:30 günlük DB yedeği (+ Google Drive).
- Yan modüller: `loyalty_points.py` (tamamlanan randevu başına 100 puan, 500 puana %10 indirim kodu), `google_calendar_sync.py`, `income_adjustments_endpoints.py`, `error_notifier.py`, `config.py`.
- Ayarlar `.env` + `site_settings.json` / `wapio_settings.json`.

### Ana iş akışı (token'lı teklif modeli)
1. Müşteri telefonunu doğrular, dövmeciyi, tarz/bölge/boyut/açıklama/referans görseli seçer → `POST /api/tattoo-requests` → talep (`new`) + referans no (RN…).
2. Dövmeci admin panelde süre (30 dk katı), fiyat, geçerlilik belirler → `POST /api/admin/tattoo-requests/<id>/offer` → `slot_offers` kaydı, talep `offered`, müşteriye WhatsApp ile token'lı link (sadakat indirimi varsa fiyata uygulanır).
3. Müşteri `slot-select.html` sayfasında sadece o süreye uygun boş saatleri görür → `POST /api/offers/<token>/choose-slot` (satır `FOR UPDATE` ile kilitlenir, çifte kullanım engellenir) → randevu oluşur.
4. Randevu durumları: `pending → confirmed → completed / cancelled / no_show`. `completed` olunca gelir kaydı + sadakat puanı; takvim ve WhatsApp bildirimleri tetiklenir.
5. `POST /api/whatsapp/webhook`: gelen mesaja otomatik karşılama, DB tabanlı cooldown.

### Frontend — vanilla JS/CSS, framework yok (`frontend/`)
- Müşteri sitesi: `index.html` + `app.js` + `style.css` (ui-v2 tasarımı; asset'ler `assets/`).
- Müşteri paneli: `customer-panel.html/js/css`. Slot seçimi: `slot-select.html/js`.
- Admin: `sp-admin-x7k.html` + `admin.js` (~2500 satır) + `admin.css`.
- API adresi: yerelde `:8000` statik sunucu → backend `:3000` (`localStorage.API_BASE_URL` ile override), canlıda aynı origin.

### Deploy
- Canlı: Docker compose + nginx (yukarıdaki madde 4). `deploy/` ve `DEPLOY_SERVER_GUIDE.md` eski systemd/`tattoo.behlulalar.online` kurulumunu anlatır, güncel değildir.
- Yerel kurulum ve DB bootstrap: `README.md` (`migrations/bootstrap_tattoo_db.sql`).

## Bilinen riskler / dikkat
- `JWT_SECRET` varsayılanı kodda sabit; prod `.env`'de gerçekten ayarlı olmalı.
- `admin_tokens` bellekte → çok worker'da token başka worker'da geçersiz görünebilir.
- `/api/admin/login` rotası `app.py`'de iki kez tanımlı (~2968 ve ~7051).
- `backend/.env`, `.env.local`, `*.log`, `backups/` commit'e girmemeli (`.gitignore`'da).

## Genel çalışma tarzı
- Küçük/orta işleri doğrudan yap. `orchestrator` skill'ini yalnızca büyük/paralel işlerde ya da prod/sunucuya dokunan işlerde yükle (global CLAUDE.md).
- Kullanıcıyla Türkçe konuş.
