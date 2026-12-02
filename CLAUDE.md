# Orange Tattoo Gallery — Dövme Randevu Sistemi

## Çalışma kuralları (HER DEĞİŞİKLİKTEN SONRA UYGULANIR)

Kalıcı yetki: Kullanıcı aşağıdaki commit / push / PR / sunucu deploy adımlarını her değişiklikten sonra yapmamı açıkça istedi. Her seferinde tekrar onay sorma.

1. **Commit:** Her anlamlı değişiklikten sonra hemen commit at (küçük, odaklı commit'ler; mesaj Türkçe veya İngilizce, ne ve neden). Secret/`.env`/log/yedek dosyalarını asla commit'leme.
2. **GitHub'a push:** Commit'ten sonra her seferinde `origin`'e (`https://github.com/behlulalar/orange_tattoo.git`) push et.
3. **Branch çalışma biçimi:**
   - `main` üzerindeysek: commit → `git push origin main`.
   - Bir feature/fix branch'indeysek (kullanıcı bazı işlerde branch ile çalışıyor): commit → branch'i push et → yoksa PR aç → CI/live testlerin geçmesini bekle (`gh pr checks`) → CI yeşilken sunucuya gönder. PR'ı kendim **merge etmem**; merge kullanıcıda.
   - Hangi branch'te olduğumuza bakıp ona göre davran; branch'i sormadan değiştirme. `main`'deyken ve iş branch gerektirecek kadar büyükse önce branch aç.
4. **Sunucuya gönderme:** Push'tan sonra (branch'te CI geçtikten sonra) değişen dosyaları sunucuya gönder, servisi yeniden başlat, health kontrolü yap.
   - Sunucu: `root@45.141.150.48`, uygulama dizini: `/opt/tattoo-randevu`, domain: `tattoo.behlulalar.online`, servis: `tattoo-randevu-backend`.
   - Sadece değişen dosyaları gönder (frontend değiştiyse `frontend/`, backend değiştiyse ilgili `backend/*.py`).
   - **`backend/.env` dosyasını sunucuya GÖNDERME / ezme.** `deploy/rsync-to-server.sh` yerel `.env`'i de gönderiyor ve `--delete` kullanıyor, ayrıca interaktif onay istiyor; bu yüzden onu olduğu gibi çalıştırma. Elle rsync/scp kullan; `--exclude '.git/' --exclude 'venv/' --exclude 'backend/.venv/' --exclude 'backend/.env*' --exclude 'backend/backups/' --exclude 'backend/*.log' --exclude 'backend/__pycache__/' --exclude '.DS_Store'` hariç tutmaları şart. Yeni dosyayı silmek için `--delete` ancak hedef netse kullan.
   - Backend değiştiyse: `ssh root@45.141.150.48 "systemctl restart tattoo-randevu-backend"` sonra `curl -s --resolve tattoo.behlulalar.online:443:127.0.0.1 https://tattoo.behlulalar.online/api/health -k` (sunucuda) ile doğrula.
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
- `deploy/` altında rsync, nginx, systemd scriptleri. Sunucu Ubuntu + Nginx + systemd. Detay: `DEPLOY_SERVER_GUIDE.md` (içindeki eski yerel yol `Dövme_Randevu_Sistemi` artık geçerli değil).
- Yerel kurulum ve DB bootstrap: `README.md` (`migrations/bootstrap_tattoo_db.sql`).

## Bilinen riskler / dikkat
- `JWT_SECRET` varsayılanı kodda sabit; prod `.env`'de gerçekten ayarlı olmalı.
- `admin_tokens` bellekte → çok worker'da token başka worker'da geçersiz görünebilir.
- `/api/admin/login` rotası `app.py`'de iki kez tanımlı (~2968 ve ~7051).
- `backend/.env`, `.env.local`, `*.log`, `backups/` commit'e girmemeli (`.gitignore`'da).

## Genel çalışma tarzı
- Küçük/orta işleri doğrudan yap. `orchestrator` skill'ini yalnızca büyük/paralel işlerde ya da prod/sunucuya dokunan işlerde yükle (global CLAUDE.md).
- Kullanıcıyla Türkçe konuş.
