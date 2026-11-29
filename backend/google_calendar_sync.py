"""
Phase 1: One-way sync PostgreSQL appointments -> single shared Google Calendar.
Google -> system is NOT implemented (manual calendar events are ignored).
"""
import logging
import os
from datetime import date, datetime, timedelta, time as dt_time

import psycopg2

from config import DATABASE_CONFIG, GOOGLE_CALENDAR_CONFIG, SITE_CONFIG

logger = logging.getLogger(__name__)

_CALENDAR_SERVICE = None
_SCOPES = ['https://www.googleapis.com/auth/calendar']

_STATUS_LABELS = {
    'pending': 'Bekliyor',
    'confirmed': 'Onaylandı',
    'completed': 'Tamamlandı',
    'cancelled': 'İptal',
    'no_show': 'Gelmedi',
}

_STYLE_LABELS = {
    'old_school': 'Old School / Traditional',
    'neo_traditional': 'Neo-Traditional',
    'realism': 'Realism',
    'fine_line': 'Fine Line / Minimalist',
    'geometric': 'Geometric',
    'watercolor': 'Watercolor',
    'irezumi': 'Irezumi',
    'blackwork': 'Blackwork',
    'tribal': 'Tribal',
    'trash_polka': 'Trash Polka',
}

_REGION_LABELS = {
    'head': 'Baş / ense',
    'neck': 'Boyun',
    'chest': 'Göğüs',
    'ribs': 'Kaburga',
    'stomach': 'Karın',
    'back_upper': 'Üst sırt',
    'back_lower': 'Alt sırt / bel',
    'shoulder': 'Omuz',
    'upper_arm': 'Üst kol',
    'forearm': 'Ön kol',
    'wrist': 'Bilek',
    'hand': 'El / parmak',
    'thigh': 'Uyluk',
    'knee': 'Diz',
    'calf': 'Baldır',
    'ankle': 'Ayak bileği',
    'foot': 'Ayak üstü',
}


def is_google_calendar_enabled():
    if not GOOGLE_CALENDAR_CONFIG.get('enabled'):
        return False
    if not GOOGLE_CALENDAR_CONFIG.get('calendar_id'):
        logger.warning('Google Calendar: GOOGLE_CALENDAR_ID tanımlı değil')
        return False
    cred_path = GOOGLE_CALENDAR_CONFIG.get('credentials_path')
    if not cred_path or not os.path.isfile(cred_path):
        logger.warning('Google Calendar: credentials dosyası bulunamadı: %s', cred_path)
        return False
    return True


def _get_calendar_service():
    global _CALENDAR_SERVICE
    if _CALENDAR_SERVICE is not None:
        return _CALENDAR_SERVICE
    from google.oauth2 import service_account
    from googleapiclient.discovery import build

    creds = service_account.Credentials.from_service_account_file(
        GOOGLE_CALENDAR_CONFIG['credentials_path'],
        scopes=_SCOPES,
    )
    _CALENDAR_SERVICE = build('calendar', 'v3', credentials=creds, cache_discovery=False)
    return _CALENDAR_SERVICE


def _connect():
    return psycopg2.connect(
        host=DATABASE_CONFIG['host'],
        port=DATABASE_CONFIG['port'],
        user=DATABASE_CONFIG['user'],
        password=DATABASE_CONFIG['password'],
        database=DATABASE_CONFIG['database'],
        **({'sslmode': DATABASE_CONFIG['sslmode']} if DATABASE_CONFIG.get('sslmode') else {}),
    )


def _time_to_str(value):
    if value is None:
        return '00:00'
    if isinstance(value, dt_time):
        return value.strftime('%H:%M')
    return str(value)[:5]


def _as_date(value):
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    return datetime.strptime(str(value)[:10], '%Y-%m-%d').date()


def _appointment_window(appointment_date, appointment_time, duration_minutes):
    """Admin paneldeki saat ile birebir (duvar saati + IANA timezone)."""
    tz_name = GOOGLE_CALENDAR_CONFIG.get('timezone', 'Europe/Istanbul')
    day = _as_date(appointment_date)
    time_str = _time_to_str(appointment_time)
    hour, minute = map(int, time_str.split(':'))
    # Google API: dateTime offset'siz + ayrı timeZone alanı (ikisi birden 400 verebilir)
    start_local = datetime.combine(day, dt_time(hour, minute))
    end_local = start_local + timedelta(minutes=int(duration_minutes or 30))
    start_iso = start_local.strftime('%Y-%m-%dT%H:%M:%S')
    end_iso = end_local.strftime('%Y-%m-%dT%H:%M:%S')
    return start_iso, end_iso, tz_name


def _phone_display(phone):
    if not phone:
        return '-'
    p = ''.join(ch for ch in str(phone).strip() if ch.isdigit())
    if len(p) == 10:
        return f'0{p}'
    if len(p) == 11 and p.startswith('0'):
        return p
    return str(phone).strip()


def _label_from_map(value, mapping):
    if not value:
        return '-'
    key = str(value).strip()
    return mapping.get(key, key.replace('_', ' ').title())


def _customer_display(name, surname, phone):
    full = f"{name or ''} {surname or ''}".strip()
    if full:
        return full
    display_phone = _phone_display(phone)
    if display_phone != '-':
        return display_phone
    return 'Müşteri'


def _build_event_body(row):
    (
        appointment_id,
        appointment_date,
        appointment_time,
        status,
        duration_minutes,
        price,
        customer_name,
        customer_surname,
        customer_phone,
        staff_name,
        body_area,
        tattoo_size,
        tattoo_style,
        request_description,
        reference_number,
        google_event_id,
    ) = row

    customer = _customer_display(customer_name, customer_surname, customer_phone)
    phone = _phone_display(customer_phone)
    status_label = _STATUS_LABELS.get(str(status), str(status))
    style_label = _label_from_map(tattoo_style, _STYLE_LABELS)
    area_label = _label_from_map(body_area, _REGION_LABELS)
    size = tattoo_size or '-'
    time_label = _time_to_str(appointment_time)
    duration = int(duration_minutes or 30)

    summary_parts = [customer]
    if phone != '-':
        summary_parts.append(phone)
    if style_label != '-':
        summary_parts.append(style_label)
    if area_label != '-':
        summary_parts.append(area_label)
    summary_parts.append(staff_name or 'Sanatçı')
    summary = ' · '.join(summary_parts)
    if status == 'completed':
        summary = f"✓ {summary}"
    elif status == 'pending':
        summary = f"⏳ {summary}"

    lines = [
        f"📅 Tarih: {_as_date(appointment_date).strftime('%d.%m.%Y')}  ⏰ Saat: {time_label}",
        f"Durum: {status_label}",
        f"Sanatçı: {staff_name or '-'}",
        '',
        '— Müşteri —',
        f"Ad Soyad: {customer}",
        f"Telefon: {phone}",
        '',
        '— Dövme —',
        f"Tarz: {style_label}",
        f"Bölge: {area_label}",
        f"Boyut: {size}",
        f"Süre: {duration} dk",
    ]
    if reference_number:
        lines.append(f"Referans No: {reference_number}")
    if request_description and str(request_description).strip():
        lines.append(f"Not: {str(request_description).strip()}")
    if price is not None and float(price or 0) > 0:
        lines.append(f"Ücret: {float(price):.2f} ₺")
    lines.extend([
        '',
        f"Randevu ID: {appointment_id}",
        SITE_CONFIG.get('business_name', ''),
    ])
    if SITE_CONFIG.get('business_phone'):
        lines.append(f"Stüdyo tel: {SITE_CONFIG['business_phone']}")
    if SITE_CONFIG.get('business_address'):
        lines.append(f"Adres: {SITE_CONFIG['business_address']}")

    start_iso, end_iso, tz = _appointment_window(
        appointment_date, appointment_time, duration_minutes
    )

    body = {
        'summary': summary[:200],
        'description': '\n'.join(lines)[:5000],
        'start': {'dateTime': start_iso, 'timeZone': tz},
        'end': {'dateTime': end_iso, 'timeZone': tz},
        'existing_event_id': google_event_id,
    }
    address = (SITE_CONFIG.get('business_address') or '').strip()
    if address:
        body['location'] = address[:500]
    return body


def _fetch_appointment_row(cursor, appointment_id):
    cursor.execute(
        """
        SELECT
            a.id,
            a.appointment_date,
            a.appointment_time,
            a.status,
            a.duration_minutes,
            a.price,
            COALESCE(c.name, ''),
            COALESCE(c.surname, ''),
            c.phone,
            s.name,
            COALESCE(tr.body_area, ''),
            COALESCE(tr.size, ''),
            COALESCE(tr.tattoo_style, ''),
            tr.description,
            tr.reference_number,
            a.google_event_id
        FROM appointments a
        JOIN customers c ON a.customer_id = c.id
        JOIN artists s ON a.staff_id = s.id
        LEFT JOIN tattoo_requests tr ON a.tattoo_request_id = tr.id
        WHERE a.id = %s
        """,
        (appointment_id,),
    )
    return cursor.fetchone()


def sync_appointment_to_google(appointment_id):
    """Create or update Google Calendar event for an appointment."""
    if not is_google_calendar_enabled():
        return None

    conn = None
    try:
        conn = _connect()
        cursor = conn.cursor()
        row = _fetch_appointment_row(cursor, appointment_id)
        if not row:
            logger.warning('Google Calendar: randevu #%s bulunamadı', appointment_id)
            return None

        payload = _build_event_body(row)
        existing_id = payload.pop('existing_event_id', None)
        calendar_id = GOOGLE_CALENDAR_CONFIG['calendar_id']
        service = _get_calendar_service()
        body = {
            key: payload[key]
            for key in ('summary', 'description', 'start', 'end', 'location')
            if key in payload
        }

        if existing_id:
            event = (
                service.events()
                .update(calendarId=calendar_id, eventId=existing_id, body=body)
                .execute()
            )
            event_id = event.get('id', existing_id)
            logger.info('Google Calendar güncellendi: apt #%s event %s', appointment_id, event_id)
        else:
            event = (
                service.events()
                .insert(calendarId=calendar_id, body=body)
                .execute()
            )
            event_id = event.get('id')
            if event_id:
                cursor.execute(
                    'UPDATE appointments SET google_event_id = %s WHERE id = %s',
                    (event_id, appointment_id),
                )
            logger.info('Google Calendar oluşturuldu: apt #%s event %s', appointment_id, event_id)

        conn.commit()
        cursor.close()
        return event_id if not existing_id else existing_id
    except Exception as e:
        if conn:
            conn.rollback()
        logger.error('Google Calendar sync hatası (apt #%s): %s', appointment_id, e, exc_info=True)
        return None
    finally:
        if conn:
            conn.close()


def delete_google_calendar_event(google_event_id):
    """Remove event from shared calendar (idempotent)."""
    if not is_google_calendar_enabled() or not google_event_id:
        return False

    try:
        service = _get_calendar_service()
        service.events().delete(
            calendarId=GOOGLE_CALENDAR_CONFIG['calendar_id'],
            eventId=google_event_id,
        ).execute()
        logger.info('Google Calendar etkinlik silindi: %s', google_event_id)
        return True
    except Exception as e:
        err = str(e).lower()
        if '404' in err or 'not found' in err:
            logger.info('Google Calendar etkinlik zaten yok: %s', google_event_id)
            return True
        logger.error('Google Calendar silme hatası (%s): %s', google_event_id, e)
        return False


def on_appointment_created(appointment_id):
    return sync_appointment_to_google(appointment_id)


def on_appointment_status_changed(appointment_id):
    return sync_appointment_to_google(appointment_id)


def on_appointment_cancelled(google_event_id):
    return delete_google_calendar_event(google_event_id)
