# Orange Tattoo — Müşteri Paneli

Orange Tattoo Gallery (Serdivan, Sakarya) için randevu sistemi giriş ekranı: telefon numarası doğrulama (OTP) akışı.
Saf HTML/CSS/vanilla JS, bağımlılık yok.

## Çalıştırma
`index.html` dosyasını tarayıcıda aç ya da:

```bash
python3 -m http.server 8000
```

## Akış
1. Ad soyad + cep telefonu (+90) + KVKK onayı → kod gönder
2. 6 haneli kod → doğrula
3. Onay ekranı → randevu oluştur

## Backend bağlantısı
`app.js` en üstündeki `api.sendCode` / `api.verifyCode` fonksiyonları şu an demo modunda:
her 6 haneli kod kabul edilir, `000000` hatalı sayılır.

## Dosyalar
- `index.html`, `style.css`, `app.js`
- `assets/img/` — portfolyo görselleri (web için küçültülmüş)
- `assets/video/` — reel videoları (portfolyodan üretildi)
