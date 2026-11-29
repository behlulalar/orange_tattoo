import os 
import json
from dotenv import load_dotenv

load_dotenv()


def build_database_config():
    """PostgreSQL bağlantı ayarları (SSL / keepalive destekli)."""
    cfg = {
        'host': os.getenv('DATABASE_HOST'),
        'port': os.getenv('DATABASE_PORT'),
        'user': os.getenv('DATABASE_USER'),
        'password': os.getenv('DATABASE_PASSWORD'),
        'database': os.getenv('DATABASE_NAME'),
        # Uzak DB / SSL'de havuzdaki idle bağlantıların kopmasını azaltır
        'keepalives': int(os.getenv('DATABASE_KEEPALIVES', '1')),
        'keepalives_idle': int(os.getenv('DATABASE_KEEPALIVES_IDLE', '30')),
        'keepalives_interval': int(os.getenv('DATABASE_KEEPALIVES_INTERVAL', '10')),
        'keepalives_count': int(os.getenv('DATABASE_KEEPALIVES_COUNT', '5')),
    }
    sslmode = (os.getenv('DATABASE_SSLMODE') or '').strip()
    if sslmode:
        cfg['sslmode'] = sslmode
    return cfg


DATABASE_CONFIG = build_database_config()

# Varsayılan Wapio ayarları (.env'den)
WAPIO_CONFIG = {
    'api_url': os.getenv('WAPIO_API_URL', 'https://my.wapio.com.tr'),
    'instance_id': os.getenv('WAPIO_INSTANCE_ID'),
    'api_token': os.getenv('WAPIO_API_TOKEN')
}

# Wapio ayarları JSON dosya yolu
WAPIO_SETTINGS_FILE = os.path.join(os.path.dirname(__file__), 'wapio_settings.json')

def get_wapio_config():
    """Dinamik Wapio config - önce JSON dosyasını kontrol et, yoksa .env kullan"""
    try:
        if os.path.exists(WAPIO_SETTINGS_FILE):
            with open(WAPIO_SETTINGS_FILE, 'r') as f:
                settings = json.load(f)
                # JSON'da değerler varsa onları kullan
                if settings.get('instance_id') and settings.get('api_token'):
                    return {
                        'api_url': WAPIO_CONFIG['api_url'],
                        'instance_id': settings['instance_id'],
                        'api_token': settings['api_token']
                    }
    except Exception:
        pass
    # JSON'da yoksa veya boşsa .env değerlerini kullan
    return WAPIO_CONFIG

def save_wapio_config(instance_id, api_token):
    """Wapio ayarlarını JSON dosyasına kaydet"""
    settings = {
        'instance_id': instance_id,
        'api_token': api_token
    }
    with open(WAPIO_SETTINGS_FILE, 'w') as f:
        json.dump(settings, f, indent=4)
    return True

# Site ayarları JSON dosya yolu
SITE_SETTINGS_FILE = os.path.join(os.path.dirname(__file__), 'site_settings.json')

def get_site_settings():
    """Site ayarlarını JSON dosyasından oku"""
    try:
        if os.path.exists(SITE_SETTINGS_FILE):
            with open(SITE_SETTINGS_FILE, 'r') as f:
                return json.load(f)
    except Exception:
        pass
    return {'banner_image': '', 'logo_image': ''}

def save_site_settings(settings):
    """Site ayarlarını JSON dosyasına kaydet"""
    with open(SITE_SETTINGS_FILE, 'w') as f:
        json.dump(settings, f, indent=4)
    return True

CODE_EXPIRATION_SECONDS = 120

# Google Calendar (Phase 1: system -> single shared calendar)
_BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
_DEFAULT_GCAL_CREDENTIALS = os.path.join(_BACKEND_DIR, 'credentials', 'google-calendar.json')

GOOGLE_CALENDAR_CONFIG = {
    'enabled': os.getenv('GOOGLE_CALENDAR_ENABLED', 'false').strip().lower() in ('1', 'true', 'yes'),
    'credentials_path': (os.getenv('GOOGLE_CALENDAR_CREDENTIALS_PATH') or _DEFAULT_GCAL_CREDENTIALS).strip(),
    'calendar_id': (os.getenv('GOOGLE_CALENDAR_ID') or '').strip(),
    'timezone': os.getenv('GOOGLE_CALENDAR_TIMEZONE', 'Europe/Istanbul').strip(),
}

# Sadakat puanı (tamamlanan randevuda kazanma, 5. dövmede indirim)
LOYALTY_CONFIG = {
    'enabled': os.getenv('LOYALTY_ENABLED', 'true').strip().lower() in ('1', 'true', 'yes'),
    'points_per_completion': int(os.getenv('LOYALTY_POINTS_PER_COMPLETION', '100')),
    'milestone_completions': int(os.getenv('LOYALTY_MILESTONE_COMPLETIONS', '5')),
    'redeem_points_cost': int(os.getenv('LOYALTY_REDEEM_POINTS', '500')),
    'discount_percent': int(os.getenv('LOYALTY_DISCOUNT_PERCENT', '10')),
    'redemption_valid_days': int(os.getenv('LOYALTY_REDEMPTION_DAYS', '90')),
}

# Site Configuration - Business Information
SITE_CONFIG = {
    'randevu_url': os.getenv('RANDEVU_URL', 'http://127.0.0.1:8000'),
    'business_name': os.getenv('BUSINESS_NAME', 'Orange Tattoo Gallery'),
    'business_phone': os.getenv('BUSINESS_PHONE', ''),
    'business_address': os.getenv('BUSINESS_ADDRESS', ''),
    'working_hours': os.getenv('WORKING_HOURS', 'Pazartesi - Cumartesi: 09:00 - 20:00\nPazar: Kapalı'),
}