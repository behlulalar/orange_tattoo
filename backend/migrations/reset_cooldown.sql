-- =============================================
-- RESET WEBHOOK COOLDOWN
-- Tarih: 2026-01-05
-- Açıklama: Webhook cooldown kayıtlarını temizlemek için
-- =============================================

-- Tüm cooldown kayıtlarını sil
DELETE FROM webhook_cooldown;

-- Veya sadece belirli bir numara için:
-- DELETE FROM webhook_cooldown WHERE phone_key = '82863491944495@lid';

