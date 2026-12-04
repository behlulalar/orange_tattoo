// Minimal admin panel for tattoo request offer flow
function getApiBase() {
  const stored = localStorage.getItem('API_BASE_URL');
  if (stored) return `${stored.replace(/\/$/, '')}/api`;

  const isLocal =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';
  const isLikelyStaticPort =
    window.location.port && window.location.port !== '3000';

  if (isLocal && isLikelyStaticPort) return 'http://127.0.0.1:3000/api';
  return '/api';
}

const API_BASE = getApiBase();

function $(id) { return document.getElementById(id); }

// =============================================
// CUSTOM MODAL HELPERS (prompt / confirm yerine)
// =============================================
let _promptResolve  = null;
let _confirmResolve = null;
let _offerFormResolve = null;
let _offerFormLoyalty = null;
let _offerPriceInputHandler = null;

function updateOfferDiscountPreview() {
  const preview = $('offer-form-discount-preview');
  const priceInput = $('offer-form-price');
  if (!preview || !_offerFormLoyalty || _offerFormLoyalty.used) {
    if (preview) preview.hidden = true;
    return;
  }
  const listPrice = parseFloat(priceInput?.value || '0') || 0;
  if (listPrice <= 0) {
    preview.hidden = true;
    return;
  }
  const pct = _offerFormLoyalty.discount_percent || 10;
  const finalPrice = Math.round(listPrice * (1 - pct / 100) * 100) / 100;
  preview.hidden = false;
  preview.textContent =
    `Müşteriye gönderilecek fiyat: ${finalPrice.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺ ` +
    `(liste ${listPrice.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺, %${pct} indirim)`;
}

// Offer form modal — süre + fiyat
function openOfferFormModal(desc = '', defaultPrice = null, loyaltyDiscount = null) {
  return new Promise((resolve) => {
    _offerFormResolve = resolve;
    _offerFormLoyalty = loyaltyDiscount;
    const overlay = $('offer-form-overlay');
    const banner = $('offer-form-loyalty-banner');
    const priceHint = $('offer-form-price-hint');
    const priceInput = $('offer-form-price');

    $('offer-form-desc').textContent = desc;
    $('offer-form-duration').value   = '120';
    $('offer-form-price').value      =
      defaultPrice != null && Number(defaultPrice) > 0 ? String(Number(defaultPrice)) : '';

    if (banner) {
      if (loyaltyDiscount && !loyaltyDiscount.used) {
        banner.hidden = false;
        banner.innerHTML =
          `<i class="fas fa-gift"></i> Sadakat kodu: <strong>${escapeHtml(loyaltyDiscount.code)}</strong> ` +
          `(%${loyaltyDiscount.discount_percent} indirim — liste fiyatı girin, müşteriye indirimli gönderilir)`;
      } else if (loyaltyDiscount?.used) {
        banner.hidden = false;
        banner.innerHTML =
          `<i class="fas fa-check-circle"></i> Kod <strong>${escapeHtml(loyaltyDiscount.code)}</strong> daha önce kullanıldı.`;
      } else {
        banner.hidden = true;
        banner.innerHTML = '';
      }
    }

    if (priceHint) {
      priceHint.textContent = loyaltyDiscount && !loyaltyDiscount.used
        ? 'Liste fiyatını girin; sadakat indirimi otomatik uygulanır.'
        : 'Randevu tamamlandığında gelir raporuna otomatik eklenir.';
    }

    if (priceInput) {
      if (_offerPriceInputHandler) {
        priceInput.removeEventListener('input', _offerPriceInputHandler);
      }
      _offerPriceInputHandler = () => updateOfferDiscountPreview();
      priceInput.addEventListener('input', _offerPriceInputHandler);
    }
    updateOfferDiscountPreview();

    overlay.style.display = 'flex';
    setTimeout(() => $('offer-form-duration')?.focus(), 50);
  });
}

function closeOfferFormModal() {
  $('offer-form-overlay').style.display = 'none';
  if (_offerFormResolve) { _offerFormResolve(null); _offerFormResolve = null; }
}

function resolveOfferForm() {
  const durationRaw = parseInt($('offer-form-duration')?.value || '0', 10);
  const priceRaw    = parseFloat($('offer-form-price')?.value  || '0') || 0;
  if (!durationRaw || durationRaw < 30 || durationRaw % 30 !== 0) {
    alert('Süre 30\'un katı olmalı (örn: 60, 90, 120)');
    return;
  }
  $('offer-form-overlay').style.display = 'none';
  if (_offerFormResolve) {
    _offerFormResolve({ duration_minutes: durationRaw, price: priceRaw });
    _offerFormResolve = null;
  }
}

function customPrompt(title, desc, defaultValue = '') {
  return new Promise((resolve) => {
    _promptResolve = resolve;
    const overlay = $('custom-prompt-overlay');
    $('custom-prompt-title').textContent = title;
    $('custom-prompt-desc').textContent = desc;
    const input = $('custom-prompt-input');
    input.value = defaultValue;
    overlay.style.display = 'flex';
    setTimeout(() => input.focus(), 50);
    input.onkeydown = (e) => { if (e.key === 'Enter') customPromptResolve(input.value); };
  });
}

function customPromptResolve(value) {
  $('custom-prompt-overlay').style.display = 'none';
  if (_promptResolve) { _promptResolve(value); _promptResolve = null; }
}

function customConfirm(title, message) {
  return new Promise((resolve) => {
    _confirmResolve = resolve;
    $('custom-confirm-title').textContent = title;
    $('custom-confirm-message').textContent = message;
    $('custom-confirm-overlay').style.display = 'flex';
  });
}

function customConfirmResolve(value) {
  $('custom-confirm-overlay').style.display = 'none';
  if (_confirmResolve) { _confirmResolve(value); _confirmResolve = null; }
}

// Time-off form modal
let _timeOffResolve = null;

function openTimeOffFormModal() {
  return new Promise((resolve) => {
    _timeOffResolve = resolve;
    const overlay = $('time-off-form-overlay');
    $('tof-date').value = new Date().toISOString().slice(0, 10);
    $('tof-fullday').checked = true;
    $('tof-time-range').style.display = 'none';
    $('tof-reason').value = '';
    overlay.style.display = 'flex';

    $('tof-fullday').onchange = function() {
      $('tof-time-range').style.display = this.checked ? 'none' : 'flex';
    };
  });
}

function closeTimeOffFormModal() {
  $('time-off-form-overlay').style.display = 'none';
  if (_timeOffResolve) { _timeOffResolve(null); _timeOffResolve = null; }
}

function submitTimeOffForm() {
  const date = $('tof-date').value;
  if (!date) return;
  const fullDay = $('tof-fullday').checked;
  const result = {
    off_date: date,
    start_time: fullDay ? null : ($('tof-start').value || '10:00'),
    end_time: fullDay ? null : ($('tof-end').value || '12:00'),
    reason: $('tof-reason').value || '',
  };
  $('time-off-form-overlay').style.display = 'none';
  if (_timeOffResolve) { _timeOffResolve(result); _timeOffResolve = null; }
}

// Offer URL Modal
function showOfferUrlModal(offerUrl, whatsappSent) {
  const overlay = $('offer-url-overlay');
  if (!overlay) return;
  $('offer-url-input').value = offerUrl || '';
  const statusEl = $('offer-url-whatsapp-status');
  if (whatsappSent) {
    statusEl.textContent = '✅ WhatsApp mesajı müşteriye başarıyla gönderildi.';
    statusEl.style.background = 'rgba(0,200,100,0.15)';
    statusEl.style.color = '#6fffc0';
    statusEl.style.border = '1px solid rgba(0,200,100,0.25)';
  } else {
    statusEl.innerHTML = '⚠️ WhatsApp henüz bağlı değil — mesaj <strong>terminale</strong> yazdırıldı. Bağlantıyı kopyalayıp manuel gönderebilirsiniz.';
    statusEl.style.background = 'rgba(255,180,0,0.12)';
    statusEl.style.color = '#ffd966';
    statusEl.style.border = '1px solid rgba(255,180,0,0.25)';
  }
  overlay.style.display = 'flex';
}

function closeOfferUrlModal() {
  const overlay = $('offer-url-overlay');
  if (overlay) overlay.style.display = 'none';
}

function copyOfferUrl() {
  const input = $('offer-url-input');
  if (!input) return;
  navigator.clipboard.writeText(input.value).then(() => {
    const btn = $('copy-offer-btn');
    if (btn) { btn.innerHTML = '<i class="fas fa-check"></i> Kopyalandı'; setTimeout(() => { btn.innerHTML = '<i class="fas fa-copy"></i> Kopyala'; }, 2000); }
  }).catch(() => {
    input.select();
    document.execCommand('copy');
  });
}

function showToast(message, type = 'success') {
  const toast = $('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.className = `toast ${type} show`;
  setTimeout(() => toast.classList.remove('show'), 3000);
}

function roleLabel(role) {
  return role === 'super_admin' ? 'Super Admin' : 'Personel';
}

function normalizePhone10(phone) {
  return String(phone || '').replace(/\D/g, '').slice(-10);
}

function updateSidebarStaffInfo(partial) {
  const staffRaw = localStorage.getItem('adminStaff');
  if (!staffRaw) return;
  let staff;
  try { staff = JSON.parse(staffRaw); } catch { return; }
  staff = { ...staff, ...partial };
  localStorage.setItem('adminStaff', JSON.stringify(staff));

  if ($('user-name')) $('user-name').textContent = staff.name || '-';
  if ($('user-role')) $('user-role').textContent = roleLabel(staff.role);
  setSuperAdminVisibility(staff.role === 'super_admin');
}

// =============================================
// SESSION / INACTIVITY TIMEOUT (30 dakika)
// =============================================
const SESSION_TIMEOUT_MS  = 30 * 60 * 1000;  // 30 dakika
const SESSION_WARNING_SEC = 60;               // Uyarı kaç saniye önce gelsin

let _inactivityTimer   = null;
let _warningTimer      = null;
let _countdownInterval = null;

function resetInactivityTimer() {
  clearTimeout(_inactivityTimer);
  clearTimeout(_warningTimer);
  // Uyarı modalı açıksa kapat
  const overlay = $('session-timeout-overlay');
  if (overlay && overlay.style.display !== 'none') return; // Uyarı gösteriliyorsa timer sıfırlama

  // (30 dk - 60 sn) sonra uyarıyı göster
  _warningTimer = setTimeout(showSessionWarning, SESSION_TIMEOUT_MS - SESSION_WARNING_SEC * 1000);
  // 30 dk sonra çıkış yap
  _inactivityTimer = setTimeout(sessionLogoutNow, SESSION_TIMEOUT_MS);
}

function showSessionWarning() {
  const overlay = $('session-timeout-overlay');
  if (!overlay) return;
  overlay.style.display = 'flex';
  let secs = SESSION_WARNING_SEC;
  $('session-countdown').textContent = secs;
  clearInterval(_countdownInterval);
  _countdownInterval = setInterval(() => {
    secs--;
    const el = $('session-countdown');
    if (el) el.textContent = secs;
    if (secs <= 0) clearInterval(_countdownInterval);
  }, 1000);
}

function sessionExtend() {
  clearInterval(_countdownInterval);
  const overlay = $('session-timeout-overlay');
  if (overlay) overlay.style.display = 'none';
  resetInactivityTimer();
}

function sessionLogoutNow() {
  clearTimeout(_inactivityTimer);
  clearTimeout(_warningTimer);
  clearInterval(_countdownInterval);
  const overlay = $('session-timeout-overlay');
  if (overlay) overlay.style.display = 'none';
  logout();
}

function startInactivityWatcher() {
  ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'].forEach((evt) => {
    document.addEventListener(evt, () => {
      // Sadece uyarı yokken timer'ı sıfırla
      const overlay = $('session-timeout-overlay');
      if (!overlay || overlay.style.display === 'none') resetInactivityTimer();
    }, { passive: true });
  });
  resetInactivityTimer();
}

function stopInactivityWatcher() {
  clearTimeout(_inactivityTimer);
  clearTimeout(_warningTimer);
  clearInterval(_countdownInterval);
}

// =============================================
// API CALL
// =============================================
async function apiCall(endpoint, options = {}) {
  const token = localStorage.getItem('adminToken');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  // 401 gelirse token geçersiz/süresi dolmuş — login ekranına at
  if (res.status === 401 && endpoint !== '/admin/login') {
    stopInactivityWatcher();
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminStaff');
    setPage(false);
    return { ok: false, status: 401, data };
  }

  return { ok: res.ok, status: res.status, data };
}

// =========================
// STAFF MODAL (create/edit)
// =========================

let staffModalState = { mode: 'create', staffId: null };

function closeStaffModal() {
  const overlay = $('staff-modal-overlay');
  if (overlay) overlay.style.display = 'none';
  $('staff-error').textContent = '';
  $('staff-id').value = '';
  $('staff-name').value = '';
  $('staff-phone').value = '';
  $('staff-password').value = '';
  $('staff-role').value = 'staff';
}

function openStaffModal({ mode, staff } = { mode: 'create', staff: null }) {
  staffModalState = { mode, staffId: staff?.id ?? null };

  const overlay = $('staff-modal-overlay');
  const title = $('staff-modal-title');
  const idEl = $('staff-id');
  const nameEl = $('staff-name');
  const phoneEl = $('staff-phone');
  const passEl = $('staff-password');
  const roleEl = $('staff-role');
  const roleSelectEl = $('staff-role-select');

  if (title) {
    title.innerHTML = mode === 'edit'
      ? '<i class="fas fa-user-pen"></i> Personeli Düzenle'
      : '<i class="fas fa-user-plus"></i> Yeni Personel';
  }

  if (idEl) idEl.value = staff?.id ? String(staff.id) : '';
  if (nameEl) nameEl.value = staff?.name || '';
  if (phoneEl) phoneEl.value = staff?.phone || '';
  if (passEl) passEl.value = '';
  if (roleEl) roleEl.value = staff?.role || 'staff';
  if (roleSelectEl) roleSelectEl.value = staff?.role || 'staff';

  if (overlay) overlay.style.display = 'flex';
}

function setPage(loggedIn) {
  $('login-page').style.display = loggedIn ? 'none' : 'block';
  $('dashboard-page').style.display = loggedIn ? 'block' : 'none';
  // Footer sadece login ekranında görünsün
  const footer = document.querySelector('.dev-footer');
  if (footer) footer.style.display = loggedIn ? 'none' : 'block';
}

function showSection(page) {
  document.querySelectorAll('.nav-item').forEach((i) => i.classList.remove('active'));
  document.querySelectorAll('.content-section').forEach((s) => (s.style.display = 'none'));

  const nav = document.querySelector(`.nav-item[data-page="${page}"]`);
  if (nav) nav.classList.add('active');

  const sec = $(`section-${page}`);
  if (sec) sec.style.display = 'block';
}

function setSuperAdminVisibility(isSuperAdmin) {
  document.querySelectorAll('.super-admin-only').forEach((el) => {
    el.style.display = isSuperAdmin ? '' : 'none';
  });
}

function formatTodayDdMmYyyy() {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = String(d.getFullYear());
  return `${dd}.${mm}.${yyyy}`;
}

function statusText(status) {
  const map = {
    pending: 'Bekliyor',
    confirmed: 'Onaylandı',
    completed: 'Tamamlandı',
    cancelled: 'İptal',
    no_show: 'Gelmedi',
  };
  return map[status] || status || '-';
}

const APT_STATUS_OPTIONS = [
  { value: 'pending', label: 'Bekliyor' },
  { value: 'confirmed', label: 'Onaylandı' },
  { value: 'completed', label: 'Tamamlandı' },
  { value: 'cancelled', label: 'İptal' },
  { value: 'no_show', label: 'Gelmedi' },
];

function renderAppointmentStatusControls(appointmentId, currentStatus) {
  const buttons = APT_STATUS_OPTIONS.map((opt) => {
    const isCurrent = opt.value === currentStatus;
    return `<button type="button" class="apt-status-btn${isCurrent ? ' is-current' : ''}" data-status-id="${appointmentId}" data-status-val="${opt.value}" ${isCurrent ? 'disabled' : ''}>${opt.label}</button>`;
  }).join('');
  return `<div class="apt-status-grid"><span class="apt-status-grid-label">Durum değiştir</span><div class="apt-status-grid-btns">${buttons}</div></div>`;
}

async function updateAppointmentStatus(appointmentId, newStatus) {
  const { ok, data } = await apiCall(`/admin/appointments/${appointmentId}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status: newStatus }),
  });
  if (!ok || !data.success) {
    showToast(data?.message || 'Durum güncellenemedi', 'error');
    return false;
  }
  showToast('Durum güncellendi', 'success');
  return true;
}

async function reloadActiveAdminAppointments() {
  const active = document.querySelector('.nav-item.active')?.getAttribute('data-page');
  if (active === 'dashboard') await loadDashboard();
  if (active === 'appointments') await loadAppointments();
  if (active === 'pending') await loadPending();
  if (active === 'all-appointments') await loadAllAppointments();
  if (active === 'past-appointments') await loadPastAppointments();
}

// =============================================
// MANUEL RANDEVU
// =============================================

function getLoggedInStaff() {
  try {
    return JSON.parse(localStorage.getItem('adminStaff') || 'null');
  } catch {
    return null;
  }
}

function isoDateToTr(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
}

function getManualApptStaffId() {
  const staff = getLoggedInStaff();
  const group = $('manual-appt-staff-group');
  const sel = $('manual-appt-staff');
  if (staff?.role === 'super_admin' && group?.style.display !== 'none' && sel?.value) {
    return parseInt(sel.value, 10);
  }
  return staff?.id != null ? parseInt(staff.id, 10) : null;
}

async function populateManualApptStaffSelect() {
  const staff = getLoggedInStaff();
  const group = $('manual-appt-staff-group');
  const sel = $('manual-appt-staff');
  if (!group || !sel) return;
  if (staff?.role !== 'super_admin') {
    group.style.display = 'none';
    return;
  }
  group.style.display = 'block';
  const { ok, data } = await apiCall('/admin/staff', { method: 'GET' });
  if (!ok || !data.success) return;
  const list = data.staff || [];
  sel.innerHTML = list.map((s) =>
    `<option value="${s.id}">${escapeHtml(s.name || '')}</option>`
  ).join('');
  if (staff.id != null) sel.value = String(staff.id);
}

async function loadManualAppointmentTimeSlots() {
  const timeSel = $('manual-appt-time');
  const errEl = $('manual-appt-error');
  if (!timeSel) return;

  const dateIso = $('manual-appt-date')?.value;
  const duration = parseInt($('manual-appt-duration')?.value || '0', 10);
  const staffId = getManualApptStaffId();

  if (!dateIso || !staffId || !duration || duration < 30) {
    timeSel.innerHTML = '<option value="">Önce tarih ve süre seçin</option>';
    timeSel.disabled = true;
    return;
  }

  timeSel.disabled = true;
  timeSel.innerHTML = '<option value="">Saatler yükleniyor...</option>';
  if (errEl) errEl.style.display = 'none';

  const dateTr = isoDateToTr(dateIso);
  const qs = new URLSearchParams({
    staff_id: String(staffId),
    date: dateTr,
    duration_minutes: String(duration),
  });

  try {
    const res = await fetch(`${API_BASE}/booked-times?${qs.toString()}`);
    const data = await res.json();
    if (!data.success) {
      timeSel.innerHTML = '<option value="">Uygun saat bulunamadı</option>';
      return;
    }
    const slots = data.available_start_slots || [];
    if (!slots.length) {
      timeSel.innerHTML = '<option value="">Bu gün için uygun saat yok</option>';
      return;
    }
    timeSel.innerHTML = '<option value="">Saat seçin</option>' +
      slots.map((t) => `<option value="${t}">${t}</option>`).join('');
    timeSel.disabled = false;
  } catch (e) {
    console.error(e);
    timeSel.innerHTML = '<option value="">Yükleme hatası</option>';
  }
}

function openManualAppointmentModal() {
  const overlay = $('manual-appointment-overlay');
  if (!overlay) return;
  $('manual-appointment-form')?.reset();
  const today = new Date();
  const iso = today.toISOString().slice(0, 10);
  if ($('manual-appt-date')) $('manual-appt-date').value = iso;
  if ($('manual-appt-duration')) $('manual-appt-duration').value = '120';
  if ($('manual-appt-whatsapp')) $('manual-appt-whatsapp').checked = true;
  const errEl = $('manual-appt-error');
  if (errEl) { errEl.textContent = ''; errEl.style.display = 'none'; }
  overlay.style.display = 'flex';
  populateManualApptStaffSelect().then(() => loadManualAppointmentTimeSlots());
  setTimeout(() => $('manual-appt-phone')?.focus(), 80);
}

function closeManualAppointmentModal() {
  const overlay = $('manual-appointment-overlay');
  if (overlay) overlay.style.display = 'none';
}

async function submitManualAppointment(e) {
  e.preventDefault();
  const errEl = $('manual-appt-error');
  const phone = normalizePhone10($('manual-appt-phone')?.value);
  const name = ($('manual-appt-name')?.value || '').trim();
  const surname = ($('manual-appt-surname')?.value || '').trim();
  const dateIso = $('manual-appt-date')?.value;
  const time = $('manual-appt-time')?.value;
  const duration = parseInt($('manual-appt-duration')?.value || '0', 10);
  const price = parseFloat($('manual-appt-price')?.value || '0') || 0;
  const sendWhatsapp = $('manual-appt-whatsapp')?.checked !== false;
  const staffId = getManualApptStaffId();

  if (!phone || phone.length !== 10) {
    if (errEl) { errEl.textContent = 'Geçerli 10 haneli telefon girin'; errEl.style.display = 'block'; }
    return;
  }
  if (!name || !surname) {
    if (errEl) { errEl.textContent = 'Ad ve soyad zorunludur'; errEl.style.display = 'block'; }
    return;
  }
  if (!dateIso || !time) {
    if (errEl) { errEl.textContent = 'Tarih ve saat seçin'; errEl.style.display = 'block'; }
    return;
  }
  if (!duration || duration < 30 || duration % 30 !== 0) {
    if (errEl) { errEl.textContent = 'Süre 30\'un katı olmalı'; errEl.style.display = 'block'; }
    return;
  }

  const btn = $('submit-manual-appointment-btn');
  if (btn) btn.disabled = true;
  if (errEl) errEl.style.display = 'none';

  // Gönderimden hemen önce takvimi yeniden kontrol et
  await loadManualAppointmentTimeSlots();
  const timeSel = $('manual-appt-time');
  const stillValid = timeSel && Array.from(timeSel.options).some(
    (o) => o.value === time && !o.disabled
  );
  if (!stillValid) {
    if (btn) btn.disabled = false;
    if (errEl) {
      errEl.textContent = 'Seçilen saat artık uygun değil. Lütfen listeden yeni saat seçin.';
      errEl.style.display = 'block';
    }
    return;
  }

  const body = {
    phone,
    name,
    surname,
    date: isoDateToTr(dateIso),
    time,
    duration_minutes: duration,
    price,
    send_whatsapp: sendWhatsapp,
  };
  if (staffId) body.staff_id = staffId;

  const { ok, data } = await apiCall('/admin/appointments/manual', {
    method: 'POST',
    body: JSON.stringify(body),
  });

  if (btn) btn.disabled = false;

  if (!ok || !data.success) {
    if (errEl) {
      errEl.textContent = data?.message || 'Randevu oluşturulamadı';
      errEl.style.display = 'block';
    }
    return;
  }

  showToast(data.message || 'Randevu oluşturuldu', 'success');
  closeManualAppointmentModal();
  await reloadActiveAdminAppointments();
}

function bindAppointmentStatusControls(container, afterSuccess) {
  container.querySelectorAll('.apt-status-btn[data-status-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (btn.disabled || btn.classList.contains('is-current')) return;
      const id = btn.getAttribute('data-status-id');
      const status = btn.getAttribute('data-status-val');
      btn.disabled = true;
      const ok = await updateAppointmentStatus(id, status);
      btn.disabled = false;
      if (!ok) return;
      if (typeof afterSuccess === 'function') await afterSuccess();
      else await reloadActiveAdminAppointments();
    });
  });
}

function renderDisabled(sectionId, title, message) {
  const sec = $(sectionId);
  if (!sec) return;
  const container = sec.querySelector('.services-list, .appointments-list, .working-hours-container, .reviews-list, .time-off-container, .all-appointments-container') || sec;
  container.innerHTML = `
    <div style="padding:16px; border:1px dashed rgba(0,0,0,.2); border-radius:12px;">
      <div style="font-weight:800; margin-bottom:8px;">${escapeHtml(title)}</div>
      <div style="color: var(--text-secondary); line-height:1.5;">${escapeHtml(message)}</div>
    </div>
  `;
}

async function login(phone, password) {
  const { ok, data } = await apiCall('/admin/login', {
    method: 'POST',
    body: JSON.stringify({ phone, password }),
  });

  if (!ok || !data.success) {
    $('login-error').textContent = data.message || 'Giriş başarısız';
    return;
  }

  localStorage.setItem('adminToken', data.token);
  localStorage.setItem('adminStaff', JSON.stringify(data.staff));

  $('user-name').textContent = data.staff.name || '-';
  $('user-role').textContent = roleLabel(data.staff.role);
  setSuperAdminVisibility(data.staff.role === 'super_admin');

  setPage(true);
  startInactivityWatcher();
  await loadDashboard();
}

function logout() {
  stopInactivityWatcher();
  localStorage.removeItem('adminToken');
  localStorage.removeItem('adminStaff');
  setPage(false);
}

function escapeHtml(text) {
  if (text === null || text === undefined) return '';
  const div = document.createElement('div');
  div.textContent = String(text);
  return div.innerHTML;
}

function formatPhonePretty(phone10) {
  const p = String(phone10 || '').replace(/\D/g, '').slice(-10);
  if (p.length !== 10) return p;
  return `${p.slice(0, 3)} ${p.slice(3, 6)} ${p.slice(6, 8)} ${p.slice(8, 10)}`;
}

/** wa.me için uluslararası format (örn. 905551234567) */
function phoneToWhatsAppIntl(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('90') && digits.length === 12) return digits;
  if (digits.startsWith('0') && digits.length === 11) return `90${digits.slice(1)}`;
  if (digits.length === 10) return `90${digits}`;
  if (digits.length >= 11) return digits;
  return null;
}

function buildWhatsAppChatUrl(phone) {
  const intl = phoneToWhatsAppIntl(phone);
  return intl ? `https://wa.me/${intl}` : null;
}

function renderWhatsAppBtnHtml(phone) {
  const waUrl = buildWhatsAppChatUrl(phone);
  if (waUrl) {
    return `<a class="action-btn whatsapp-btn" href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" title="WhatsApp'ta müşteriyle yazış">
      <i class="fab fa-whatsapp"></i> WhatsApp'ta Aç
    </a>`;
  }
  return `<button type="button" class="action-btn whatsapp-btn" disabled title="Telefon numarası yok">
    <i class="fab fa-whatsapp"></i> WhatsApp'ta Aç
  </button>`;
}

function renderTattooRequests(items, containerId = 'tattoo-requests-list', isOffered = false) {
  const container = $(containerId);
  if (!container) return;
  if (!items || items.length === 0) {
    container.innerHTML = isOffered
      ? '<p class="empty-message">Henüz gönderilmiş teklif yok</p>'
      : '<p class="empty-message">Bekleyen talep yok</p>';
    return;
  }

  // Ensure image modal exists
  if (!document.getElementById('tr-image-modal-overlay')) {
    const overlay = document.createElement('div');
    overlay.id = 'tr-image-modal-overlay';
    overlay.className = 'tr-image-modal-overlay';
    overlay.innerHTML = `
      <div class="tr-image-modal">
        <button class="tr-image-modal-close" type="button" aria-label="Kapat">
          <i class="fas fa-times"></i>
        </button>
        <img id="tr-image-modal-img" alt="Referans görsel" />
      </div>
    `;
    document.body.appendChild(overlay);

    const close = () => overlay.classList.remove('active');
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });
    overlay.querySelector('.tr-image-modal-close')?.addEventListener('click', close);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
    });
  }

  const openImageModal = (src) => {
    const overlay = document.getElementById('tr-image-modal-overlay');
    const img = document.getElementById('tr-image-modal-img');
    if (!overlay || !img) return;
    img.src = src;
    overlay.classList.add('active');
  };

  container.innerHTML = items
    .map((tr) => {
      const createdAt = tr.created_at || '-';
      const customerName = tr.customer?.full_name ? tr.customer.full_name : '';
      const customerPhone = tr.customer?.phone ? `0${tr.customer.phone}` : '-';
      const customerText = customerName ? `${customerName} · ${customerPhone}` : customerPhone;

      const statusRaw = String(tr.status || 'new');
      const statusLabel = statusRaw === 'new' ? 'Yeni' : statusRaw;

      const img = tr.reference_image
        ? `
          <div class="tr-image">
            <button class="tr-image-btn" type="button" data-image="${escapeHtml(tr.reference_image)}">
              <img class="tr-image-thumb" src="${escapeHtml(tr.reference_image)}" alt="Referans" />
              <span class="tr-image-cta"><i class="fas fa-up-right-and-down-left-from-center"></i> Büyüt</span>
            </button>
          </div>
        `
        : `<div class="tr-image-empty">Görsel yok</div>`;

      const refNo = tr.reference_number ? escapeHtml(tr.reference_number) : '';
      const refBadge = refNo
        ? `<span class="tr-ref-code" title="Talep referansı — müşteriye iletin">${refNo}</span>`
        : '';

      const waBtn = renderWhatsAppBtnHtml(tr.customer?.phone);

      const loyaltyBadge = tr.loyalty_discount
        ? `<span class="tr-badge tr-badge-loyalty${tr.loyalty_discount.used ? ' is-used' : ''}">
             <i class="fas fa-gift"></i>
             ${escapeHtml(tr.loyalty_discount.code)}
             (%${tr.loyalty_discount.discount_percent}${tr.loyalty_discount.used ? ' — kullanıldı' : ''})
           </span>`
        : '';

      return `
        <div class="appointment-card tattoo-request-card status-pending" data-ref="${refNo}">
          <div class="tr-header">
            <div class="tr-title">
              ${refBadge}
              <div class="tr-created"><i class="fas fa-calendar-alt"></i> ${escapeHtml(createdAt)}</div>
              <div class="tr-customer"><i class="fas fa-user"></i> ${escapeHtml(customerText)}</div>
            </div>
            <span class="status-badge pending">${escapeHtml(statusLabel)}</span>
          </div>

          <div class="tr-body">
            <div class="tr-left">
              <div class="tr-row">
                <div class="tr-row-label"><i class="fas fa-user-tie"></i> Dövmeci</div>
                <div class="tr-row-value">${escapeHtml(tr.staff?.name || '-')}</div>
              </div>

              <div class="tr-badges">
                ${loyaltyBadge}
                ${tr.tattoo_style ? `<span class="tr-badge"><i class="fas fa-palette"></i> ${escapeHtml(tr.tattoo_style)}</span>` : ''}
                <span class="tr-badge"><i class="fas fa-pen-nib"></i> ${escapeHtml(tr.body_area || 'Bölge belirtilmedi')}</span>
                <span class="tr-badge"><i class="fas fa-ruler-combined"></i> ${escapeHtml(tr.size || 'Boyut belirtilmedi')}</span>
              </div>

              <div class="tr-desc">
                <div class="tr-row-label"><i class="fas fa-align-left"></i> Açıklama</div>
                <div class="tr-desc-text">${escapeHtml(tr.description || '—')}</div>
              </div>
            </div>

            <div class="tr-right">
              <div class="tr-row-label"><i class="fas fa-image"></i> Referans</div>
              ${img}
            </div>
          </div>

          <div class="appointment-actions tattoo-request-actions">
            ${isOffered
              ? `<button class="action-btn" data-resend="${tr.id}" style="background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.2);">
                   <i class="fas fa-rotate-right"></i> Yeni Link Gönder
                 </button>`
              : `<button class="action-btn review-btn" data-offer="${tr.id}">
                   <i class="fas fa-paper-plane"></i> Süre Belirle & Link Gönder
                 </button>`
            }
            ${waBtn}
          </div>
        </div>
      `;
    })
    .join('');

  // Image preview click
  container.querySelectorAll('button[data-image]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const src = btn.getAttribute('data-image') || '';
      if (!src) return;
      // Prefer modal; fallback to new tab if browser blocks data URLs
      try {
        openImageModal(src);
      } catch {
        window.open(src, '_blank', 'noopener,noreferrer');
      }
    });
  });

  // Yeni teklif gönder (Dövme Talepleri)
  container.querySelectorAll('button[data-offer]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-offer');
      const tr = items.find((item) => String(item.id) === String(id));
      const result = await openOfferFormModal(
        'Müşteriye gönderilecek teklif bilgilerini girin.',
        null,
        tr?.loyalty_discount || null
      );
      if (!result) return;
      btn.disabled = true;
      try {
        const { ok, data } = await apiCall(`/admin/tattoo-requests/${id}/offer`, {
          method: 'POST',
          body: JSON.stringify({ duration_minutes: result.duration_minutes, price: result.price }),
        });
        if (!ok || !data.success) {
          showToast(data.message || 'Link gönderilemedi', 'error');
          return;
        }
        showOfferUrlModal(data.offer_url, data.whatsapp_sent);
        showToast(data.message || 'Teklif gönderildi', 'success');
        await loadTattooRequests();
        await loadOfferedRequests();
      } finally {
        btn.disabled = false;
      }
    });
  });

  // Yeniden link gönder (Gönderilen Teklifler)
  container.querySelectorAll('button[data-resend]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-resend');
      const tr = items.find((item) => String(item.id) === String(id));
      const result = await openOfferFormModal(
        'Mevcut teklif iptal edilir, yeni link oluşturulur.',
        null,
        tr?.loyalty_discount || null
      );
      if (!result) return;
      btn.disabled = true;
      try {
        const { ok, data } = await apiCall(`/admin/tattoo-requests/${id}/offer`, {
          method: 'POST',
          body: JSON.stringify({ duration_minutes: result.duration_minutes, price: result.price }),
        });
        if (!ok || !data.success) {
          showToast(data.message || 'Link gönderilemedi', 'error');
          return;
        }
        showOfferUrlModal(data.offer_url, data.whatsapp_sent);
        await loadOfferedRequests();
      } finally {
        btn.disabled = false;
      }
    });
  });
}

function getTattooRefSearchParam(inputId) {
  const el = $(inputId);
  const q = (el?.value || '').trim().toUpperCase();
  return q ? `&reference=${encodeURIComponent(q)}` : '';
}

async function loadTattooRequests() {
  const container = $('tattoo-requests-list');
  if (!container) return;
  container.innerHTML = '<p class="empty-message">Yükleniyor...</p>';
  const refQ = getTattooRefSearchParam('tattoo-ref-search');
  const { ok, data } = await apiCall(`/admin/tattoo-requests?status=new${refQ}`, { method: 'GET' });
  if (!ok || !data.success) {
    container.innerHTML = `<p class="empty-message">Hata: ${escapeHtml(data.message || 'Yüklenemedi')}</p>`;
    return;
  }
  const items = data.tattoo_requests || [];
  // Badge güncelle
  const badge = $('new-requests-badge');
  if (badge) {
    badge.textContent = String(items.length);
    badge.style.display = items.length > 0 ? 'inline-flex' : 'none';
  }
  renderTattooRequests(items, 'tattoo-requests-list', false);
}

async function loadOfferedRequests() {
  const container = $('offered-requests-list');
  if (!container) return;
  container.innerHTML = '<p class="empty-message">Yükleniyor...</p>';
  const refQ = getTattooRefSearchParam('offered-ref-search');
  const { ok, data } = await apiCall(`/admin/tattoo-requests?status=offered${refQ}`, { method: 'GET' });
  if (!ok || !data.success) {
    container.innerHTML = `<p class="empty-message">Hata: ${escapeHtml(data.message || 'Yüklenemedi')}</p>`;
    return;
  }
  const items = data.tattoo_requests || [];
  // pending-badge (Gönderilen Teklifler sayacı) güncelle
  const badge = $('pending-badge');
  if (badge) badge.textContent = String(items.length);
  renderTattooRequests(items, 'offered-requests-list', true);
}

function renderAppointmentsGrouped(containerId, items) {
  const container = $(containerId);
  if (!container) return;
  if (!items || items.length === 0) {
    container.innerHTML = '<p class="empty-message">Kayıt yok</p>';
    return;
  }

  // Tarihe göre grupla
  const groups = {};
  items.forEach((a) => {
    if (!groups[a.date]) groups[a.date] = [];
    groups[a.date].push(a);
  });

  // Tarihleri sırala (en yakın önce)
  const sortedDates = Object.keys(groups).sort((x, y) => {
    const parse = (s) => { const [d,m,yr] = s.split('.'); return new Date(yr, m-1, d); };
    return parse(x) - parse(y);
  });

  let html = '';
  sortedDates.forEach((date) => {
    const dayItems = groups[date];
    const { label, dayName, dayNum, monthName, year } = formatDateParts(date);
    const isToday = (() => {
      const [d,m,y] = date.split('.').map(Number);
      const t = new Date(); return t.getFullYear()===y && t.getMonth()+1===m && t.getDate()===d;
    })();
    html += `<div class="apt-date-group">
      <div class="apt-date-card${isToday ? ' apt-date-card--today' : ''}">
        <div class="apt-date-card-left">
          <span class="apt-date-num">${dayNum}</span>
          <span class="apt-date-month">${monthName} ${year}</span>
        </div>
        <div class="apt-date-card-right">
          <span class="apt-date-dayname">${dayName}</span>
          <span class="apt-date-count">${dayItems.length} randevu</span>
        </div>
      </div>
      <div class="apt-date-cards">`;
    dayItems.forEach((a) => {
      const customer = a.customer?.full_name ? a.customer.full_name : `0${a.customer?.phone || '-'}`;
      const artist   = a.staff?.name || '-';
      const tr       = a.tattoo_request || {};
      const price    = parseFloat(a.price || 0);
      const priceRow = price > 0
        ? `<div class="apt-detail-row">
             <span class="apt-detail-icon"><i class="fas fa-tag"></i></span>
             <span class="apt-detail-label">Fiyat:</span>
             <span class="apt-detail-value" style="color:#c9a227;font-weight:700;">${price.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺</span>
           </div>`
        : '';
      html += `
        <div class="appointment-card status-${escapeHtml(a.status)}" data-apt-id="${a.id}">
          <div class="apt-card-top">
            <div class="apt-datetime">
              <div class="appointment-time"><i class="fas fa-clock"></i> ${escapeHtml(a.time)}</div>
            </div>
            <span class="status-badge ${escapeHtml(a.status)}">${escapeHtml(statusText(a.status))}</span>
          </div>
          <div class="apt-card-body">
            <div class="apt-detail-row">
              <span class="apt-detail-icon"><i class="fas fa-user"></i></span>
              <span class="apt-detail-label">Müşteri:</span>
              <span class="apt-detail-value">${escapeHtml(customer)}</span>
            </div>
            <div class="apt-detail-row">
              <span class="apt-detail-icon"><i class="fas fa-paint-brush"></i></span>
              <span class="apt-detail-label">Dövmeci:</span>
              <span class="apt-detail-value">${escapeHtml(artist)}</span>
            </div>
            <div class="apt-detail-row">
              <span class="apt-detail-icon"><i class="fas fa-clock"></i></span>
              <span class="apt-detail-label">Süre:</span>
              <span class="apt-detail-value">${a.duration_minutes || 30} dk</span>
            </div>
            ${tr.body_area ? `<div class="apt-detail-row">
              <span class="apt-detail-icon"><i class="fas fa-map-marker-alt"></i></span>
              <span class="apt-detail-label">Bölge:</span>
              <span class="apt-detail-value">${escapeHtml(tr.body_area)}</span>
            </div>` : ''}
            ${priceRow}
          </div>
          <div class="apt-card-footer">
            ${renderAppointmentStatusControls(a.id, a.status)}
            ${renderWhatsAppBtnHtml(a.customer?.phone)}
          </div>
        </div>`;
    });
    html += `</div></div>`;
  });

  container.innerHTML = html;
  bindAppointmentStatusControls(container, loadAllAppointments);
}

function formatDateParts(dateStr) {
  const [d, m, y] = dateStr.split('.').map(Number);
  const months = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
  const days   = ['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'];
  const dateObj = new Date(y, m - 1, d);
  return {
    label:     `${d} ${months[m-1]} ${y}`,
    dayNum:    String(d).padStart(2, '0'),
    monthName: months[m - 1],
    year:      y,
    dayName:   days[dateObj.getDay()],
  };
}

function renderAppointments(containerId, items) {
  const container = $(containerId);
  if (!container) return;
  if (!items || items.length === 0) {
    container.innerHTML = '<p class="empty-message">Kayıt yok</p>';
    return;
  }

  container.innerHTML = items
    .map((a) => {
      const customer = a.customer?.full_name ? a.customer.full_name : `0${a.customer?.phone || '-'}`;
      const artist = a.staff?.name || '-';
      const tr = a.tattoo_request || {};
      const price = parseFloat(a.price || 0);
      const priceRow = price > 0
        ? `<div class="apt-detail-row">
             <span class="apt-detail-icon"><i class="fas fa-tag"></i></span>
             <span class="apt-detail-label">Fiyat:</span>
             <span class="apt-detail-value" style="color:#c9a227;font-weight:700;">${price.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺</span>
           </div>`
        : '';

      return `
        <div class="appointment-card status-${escapeHtml(a.status)}">
          <div class="apt-card-top">
            <div class="apt-datetime">
              <div class="appointment-date"><i class="fas fa-calendar-alt"></i> ${escapeHtml(a.date)}</div>
              <div class="appointment-time"><i class="fas fa-clock"></i> ${escapeHtml(a.time)}</div>
            </div>
            <span class="status-badge ${escapeHtml(a.status)}">${escapeHtml(statusText(a.status))}</span>
          </div>
          <div class="apt-card-body">
            <div class="apt-detail-row">
              <span class="apt-detail-icon"><i class="fas fa-user"></i></span>
              <span class="apt-detail-label">Müşteri:</span>
              <span class="apt-detail-value">${escapeHtml(customer)}</span>
            </div>
            <div class="apt-detail-row">
              <span class="apt-detail-icon"><i class="fas fa-paint-brush"></i></span>
              <span class="apt-detail-label">Dövmeci:</span>
              <span class="apt-detail-value">${escapeHtml(artist)}</span>
            </div>
            <div class="apt-detail-row">
              <span class="apt-detail-icon"><i class="fas fa-clock"></i></span>
              <span class="apt-detail-label">Süre:</span>
              <span class="apt-detail-value">${a.duration_minutes || 30} dk</span>
            </div>
            ${tr.body_area ? `<div class="apt-detail-row">
              <span class="apt-detail-icon"><i class="fas fa-map-marker-alt"></i></span>
              <span class="apt-detail-label">Bölge:</span>
              <span class="apt-detail-value">${escapeHtml(tr.body_area)}</span>
            </div>` : ''}
            ${priceRow}
          </div>
          <div class="apt-card-footer">
            ${renderAppointmentStatusControls(a.id, a.status)}
            ${renderWhatsAppBtnHtml(a.customer?.phone)}
          </div>
        </div>
      `;
    })
    .join('');

  bindAppointmentStatusControls(container);
}

async function loadDashboard() {
  showSection('dashboard');
  const { ok, data } = await apiCall('/admin/dashboard', { method: 'GET' });
  if (!ok || !data.success) {
    showToast(data.message || 'Dashboard yüklenemedi', 'error');
    return;
  }
  const d = data.dashboard;
  $('dashboard-date').textContent = d.date || '-';
  $('stat-today-total').textContent = d.today.total ?? 0;
  $('stat-today-pending').textContent = d.today.pending ?? 0;
  $('stat-today-confirmed').textContent = d.today.confirmed ?? 0;
  $('stat-today-completed').textContent = d.today.completed ?? 0;

  // Today's appointments list (tamamlananlar Geçmiş Randevular'da)
  const today = formatTodayDdMmYyyy();
  const ap = await apiCall(
    `/admin/appointments?date=${encodeURIComponent(today)}&exclude_completed=true`,
    { method: 'GET' }
  );
  if (ap.ok && ap.data.success) {
    renderAppointments('today-appointments', ap.data.appointments || []);
  } else {
    $('today-appointments').innerHTML = '<p class="empty-message">Yüklenemedi</p>';
  }

  // Sidebar badge'lerini arka planda güncelle (dashboard'da görünür olsun)
  apiCall('/admin/tattoo-requests?status=new', { method: 'GET' }).then(({ ok, data }) => {
    if (!ok || !data.success) return;
    const items = data.tattoo_requests || [];
    const nb = $('new-requests-badge');
    if (nb) { nb.textContent = String(items.length); nb.style.display = items.length > 0 ? 'inline-flex' : 'none'; }
  });
  apiCall('/admin/tattoo-requests?status=offered', { method: 'GET' }).then(({ ok, data }) => {
    if (!ok || !data.success) return;
    const cnt = (data.tattoo_requests || []).length;
    const badge = $('pending-badge');
    if (badge) badge.textContent = String(cnt);
  });
}

async function loadAppointments() {
  const container = $('all-appointments');
  if (!container) return;
  container.innerHTML = '<p class="empty-message">Yükleniyor...</p>';

  const status = $('filter-status')?.value || '';
  const start = $('appointments-start-date')?.value || '';
  const end = $('appointments-end-date')?.value || '';

  const qs = new URLSearchParams();
  if (status) {
    qs.set('status', status);
  } else {
    // Durum seçilmemişse tamamlananları hariç tut — onlar Geçmiş Randevular'da
    qs.set('exclude_completed', 'true');
  }
  if (start) qs.set('start_date', start);
  if (end) qs.set('end_date', end);

  const { ok, data } = await apiCall(`/admin/appointments?${qs.toString()}`, { method: 'GET' });
  if (!ok || !data.success) {
    container.innerHTML = `<p class="empty-message">Hata: ${escapeHtml(data.message || 'Yüklenemedi')}</p>`;
    return;
  }
  _appointmentsData = data.appointments || [];
  renderAppointmentsGrouped('all-appointments', _appointmentsData);

  // Tabloyu liste ile senkronla: randevuların olduğu haftaya konumlan
  setWeekStart('all-appointments-table', pickRelevantWeekStart(_appointmentsData));

  // Tablo görünümü aktifse onu da güncelle
  const tableView = $('appointments-table-view');
  if (tableView && tableView.style.display !== 'none') {
    void renderAppointmentsTable(_appointmentsData, 'all-appointments-table');
  }
}

// =============================================
// TABLE VIEW
// =============================================
function timeToMinutes(t) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}
function minutesToTime(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;
}

const DEFAULT_SCHEDULE_START_MINS = 9 * 60;   // 09:00
const DEFAULT_SCHEDULE_END_MINS = 21 * 60;    // 21:00 (son slot 20:30)
const _scheduleRangeCache = {};

function buildScheduleTimeSlots(startMins = DEFAULT_SCHEDULE_START_MINS, endMins = DEFAULT_SCHEDULE_END_MINS) {
  const times = [];
  for (let m = startMins; m < endMins; m += 30) {
    times.push(minutesToTime(m));
  }
  return times;
}

function workingHoursToRange(workingHours) {
  let minM = null;
  let maxM = null;
  (workingHours || []).forEach((wh) => {
    if (wh.is_available === false) return;
    const st = timeToMinutes((wh.start_time || '09:00').slice(0, 5));
    let en;
    const endRaw = (wh.end_time || '20:00').slice(0, 5);
    if (endRaw === '00:00' || endRaw === '24:00') {
      en = 24 * 60;
    } else {
      en = timeToMinutes(endRaw);
    }
    if (en <= st) en = 24 * 60;
    minM = minM === null ? st : Math.min(minM, st);
    maxM = maxM === null ? en : Math.max(maxM, en);
  });
  if (minM === null) {
    return { start: DEFAULT_SCHEDULE_START_MINS, end: DEFAULT_SCHEDULE_END_MINS };
  }
  return { start: minM, end: maxM };
}

function getTableStaffIdForHours(tableContainerId) {
  if (tableContainerId === 'all-appointments-table-container') {
    const v = $('all-appointments-staff-filter')?.value;
    return v ? parseInt(v, 10) : null;
  }
  try {
    const staff = JSON.parse(localStorage.getItem('adminStaff') || 'null');
    return staff?.id != null ? parseInt(staff.id, 10) : null;
  } catch {
    return null;
  }
}

function jsDateToDbDayOfWeek(dateObj) {
  // Backend: 0=Pazar, 1=Pazartesi, ... 6=Cumartesi (JS getDay() ile aynı)
  return dateObj.getDay();
}

function dayWorkingHoursToRange(wh) {
  if (!wh || wh.is_available === false) return null;
  const st = timeToMinutes((wh.start_time || '09:00').slice(0, 5));
  let en;
  const endRaw = (wh.end_time || '20:00').slice(0, 5);
  if (endRaw === '00:00' || endRaw === '24:00') {
    en = 24 * 60;
  } else {
    en = timeToMinutes(endRaw);
  }
  if (en <= st) en = 24 * 60;
  return { start: st, end: en };
}

function extendRangeFromAppointment(range, apt) {
  if (!apt?.time) return range;
  const st = timeToMinutes(apt.time.slice(0, 5));
  const en = st + (apt.duration_minutes || 30);
  return {
    start: Math.min(range.start, st),
    end: Math.max(range.end, en),
  };
}

async function fetchScheduleWorkingHours(staffId) {
  const cacheKey = staffId ? `wh_s${staffId}` : 'wh_all';
  if (_scheduleRangeCache[cacheKey]) return _scheduleRangeCache[cacheKey];

  let workingHours = [];

  if (staffId) {
    const { ok, data } = await apiCall(`/admin/working-hours?staff_id=${staffId}`, { method: 'GET' });
    if (ok && data.success) workingHours = data.working_hours || [];
  } else {
    let staff;
    try { staff = JSON.parse(localStorage.getItem('adminStaff') || 'null'); } catch { staff = null; }
    if (staff?.role === 'super_admin') {
      const { ok, data } = await apiCall('/admin/staff', { method: 'GET' });
      if (ok && data.success && (data.staff || []).length) {
        const merged = new Map();
        for (const s of data.staff) {
          const whRes = await apiCall(`/admin/working-hours?staff_id=${s.id}`, { method: 'GET' });
          if (!whRes.ok || !whRes.data.success) continue;
          (whRes.data.working_hours || []).forEach((wh) => {
            const key = wh.day_of_week;
            const existing = merged.get(key);
            if (!existing) {
              merged.set(key, { ...wh });
              return;
            }
            const a = dayWorkingHoursToRange(existing);
            const b = dayWorkingHoursToRange(wh);
            if (!a) return;
            if (!b) return;
            merged.set(key, {
              ...existing,
              is_available: true,
              start_time: minutesToTime(Math.min(a.start, b.start)),
              end_time: minutesToTime(Math.max(a.end, b.end)),
            });
          });
        }
        workingHours = [...merged.values()];
      }
    } else {
      const { ok, data } = await apiCall('/admin/working-hours', { method: 'GET' });
      if (ok && data.success) workingHours = data.working_hours || [];
    }
  }

  _scheduleRangeCache[cacheKey] = workingHours;
  return workingHours;
}

/** Takvim tablosu saat sütunları — backend ile aynı kaynak (randevuya göre daralmaz) */
async function fetchScheduleGridTimes(staffId) {
  const cacheKey = `grid_${staffId || 'all'}`;
  if (_scheduleRangeCache[cacheKey]) return _scheduleRangeCache[cacheKey];

  const qs = new URLSearchParams();
  if (staffId) qs.set('staff_id', String(staffId));

  const { ok, data } = await apiCall(`/admin/schedule-grid-times?${qs.toString()}`, { method: 'GET' });
  let times = buildScheduleTimeSlots();
  if (ok && data.success && Array.isArray(data.times) && data.times.length) {
    times = data.times.map((t) => String(t).slice(0, 5));
  }

  _scheduleRangeCache[cacheKey] = times;
  return times;
}

/** Randevu çalışma saatleri dışındaysa sütunlara ekle */
function ensureAppointmentTimesInGrid(times, appointmentsInWeek) {
  const set = new Set(times);
  let minM = times.length ? timeToMinutes(times[0]) : DEFAULT_SCHEDULE_START_MINS;
  let maxM = times.length ? timeToMinutes(times[times.length - 1]) + 30 : DEFAULT_SCHEDULE_END_MINS;

  (appointmentsInWeek || []).forEach((apt) => {
    if (!apt?.time) return;
    const st = timeToMinutes(apt.time.slice(0, 5));
    const en = st + (apt.duration_minutes || 30);
    minM = Math.min(minM, st);
    maxM = Math.max(maxM, en);
    for (let m = st; m < en; m += 30) {
      set.add(minutesToTime(m));
    }
  });

  return [...set].sort((a, b) => timeToMinutes(a) - timeToMinutes(b));
}

function isDayClosedForSchedule(workingHours, dateObj) {
  const whByDay = new Map();
  (workingHours || []).forEach((wh) => whByDay.set(Number(wh.day_of_week), wh));
  const wh = whByDay.get(jsDateToDbDayOfWeek(dateObj));
  return !wh || wh.is_available === false || !dayWorkingHoursToRange(wh);
}

let _appointmentsData    = [];   // Randevular section
let _allAppointmentsData = [];   // Tüm Randevular section
const _tableWeekStartByContainer = {};

function normalizeDateOnly(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function addDays(base, days) {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() + days);
  return d;
}
function formatTrDate(d) {
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
}
function formatWeekDayShort(d) {
  return new Intl.DateTimeFormat('tr-TR', { weekday: 'short' }).format(d);
}
/** Takvim haftası: Pazartesi başlangıç */
function getMondayOfWeek(dateObj) {
  const d = normalizeDateOnly(dateObj);
  const dow = d.getDay(); // 0 Pazar, 1 Pazartesi
  const diff = dow === 0 ? -6 : 1 - dow;
  return addDays(d, diff);
}

function getWeekStart(tableContainerId) {
  if (!_tableWeekStartByContainer[tableContainerId]) {
    _tableWeekStartByContainer[tableContainerId] = getMondayOfWeek(new Date());
  }
  return normalizeDateOnly(_tableWeekStartByContainer[tableContainerId]);
}

function setWeekStart(tableContainerId, dateObj) {
  _tableWeekStartByContainer[tableContainerId] = getMondayOfWeek(dateObj);
}

/** "gg.aa.yyyy" -> Date (geçersizse null) */
function parseTrDate(s) {
  const parts = String(s || '').split('.');
  if (parts.length !== 3) return null;
  const d = parseInt(parts[0], 10);
  const mo = parseInt(parts[1], 10);
  const y = parseInt(parts[2], 10);
  if (!d || !mo || !y) return null;
  return new Date(y, mo - 1, d);
}

/** Tablo görünümünü liste ile senkron tutmak için: randevuların bulunduğu haftaya konumlan.
 *  Öncelik bugünden itibaren en yakın gelecekteki randevu, yoksa en yakın geçmiş randevu. */
function pickRelevantWeekStart(items) {
  const dates = (items || [])
    .map((a) => parseTrDate(a.date))
    .filter(Boolean)
    .map(normalizeDateOnly);
  if (!dates.length) return getMondayOfWeek(new Date());
  const today = normalizeDateOnly(new Date());
  const upcoming = dates.filter((d) => d >= today).sort((a, b) => a - b);
  const chosen = upcoming.length ? upcoming[0] : dates.sort((a, b) => b - a)[0];
  return getMondayOfWeek(chosen);
}

async function renderAppointmentsTable(itemsRaw, tableContainerId) {
  let items = [...(itemsRaw || [])];
  const wrap = $(tableContainerId);
  if (!wrap) return;

  const weekStart = getWeekStart(tableContainerId);
  const weekDates = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekDateStrings = weekDates.map(formatTrDate);
  const weekDateSet = new Set(weekDateStrings);

  items = items.filter((a) => a.date && weekDateSet.has(a.date));

  const staffIdForHours = getTableStaffIdForHours(tableContainerId);
  const workingHours = await fetchScheduleWorkingHours(staffIdForHours);
  let times = await fetchScheduleGridTimes(staffIdForHours);
  times = ensureAppointmentTimesInGrid(times, items);

  const dates = weekDateStrings;
  const rangeLabel = `${dates[0]} - ${dates[dates.length - 1]}`;

  // Randevunun kapladığı tüm slotları işaretle: "date_time" → {apt, isStart}
  const occupiedMap = {};
  items.forEach((a) => {
    const startMins = a.time ? (parseInt(a.time.slice(0,2))*60 + parseInt(a.time.slice(3,5))) : 0;
    const slots = Math.ceil((a.duration_minutes || 30) / 30);
    for (let i = 0; i < slots; i++) {
      const m = startMins + i * 30;
      const t = `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
      occupiedMap[`${a.date}_${t}`] = { apt: a, isStart: i === 0 };
    }
  });

  const statusColors = {
    confirmed: '#16a34a', pending: '#d97706',
    completed: '#2563eb', cancelled: '#dc2626', no_show: '#6b7280'
  };

  const thead = `<thead>
      <tr>
        <th class="sch-date-col">Tarih</th>
        ${times.map(t => {
          const endT = minutesToTime(timeToMinutes(t) + 30);
          return `<th class="sch-time-col">${t}<br><span style="font-weight:400;opacity:0.5;font-size:0.65rem;">${endT}</span></th>`;
        }).join('')}
      </tr>
    </thead>`;

  const datesWithAppts = new Set(items.map((a) => a.date));

  const tbody = dates.map((date, idxDate) => {
    const dateObj = weekDates[idxDate];
    const dayClosed = isDayClosedForSchedule(workingHours, dateObj);
    const finalCells = [];
    let skipUntilIdx = -1;

    // Gün kapalı olsa bile o güne ait randevu varsa gizleme — randevuları göster
    if (dayClosed && !datesWithAppts.has(date)) {
      return `<tr>
        <td class="sch-date-cell"><strong>${escapeHtml(formatWeekDayShort(dateObj))}</strong><br>${escapeHtml(date)}</td>
        <td class="sch-cell sch-day-closed" colspan="${times.length}">Kapalı</td>
      </tr>`;
    }

    times.forEach((time, idx) => {
      if (idx <= skipUntilIdx) return;

      const key = `${date}_${time}`;
      const slot = occupiedMap[key];

      if (slot && slot.isStart) {
        const a = slot.apt;
        const customer = a.customer?.full_name || `0${a.customer?.phone || ''}`;
        const color = statusColors[a.status] || '#6b7280';
        const slotsNeeded = Math.ceil((a.duration_minutes || 30) / 30);

        let colSpan = 0;
        for (let i = 0; i < slotsNeeded; i++) {
          if (idx + i < times.length) colSpan++;
        }
        skipUntilIdx = idx + colSpan - 1;

        const startT = a.time.slice(0, 5);
        const endMins = timeToMinutes(startT) + (a.duration_minutes || 30);
        const endT = minutesToTime(endMins);

        finalCells.push(`<td class="sch-cell sch-apt" colspan="${colSpan}">
            <div class="sch-apt-card" style="border-left:3px solid ${color};">
              <div class="sch-apt-customer">${escapeHtml(customer)}</div>
              <div class="sch-apt-meta">${startT}–${endT} · ${escapeHtml(a.staff?.name || '')}</div>
              <span class="sch-apt-badge" style="background:${color}22;color:${color};">${escapeHtml(statusText(a.status))}</span>
            </div>
          </td>`);
      } else {
        finalCells.push('<td class="sch-cell sch-empty"></td>');
      }
    });

    return `<tr>
        <td class="sch-date-cell"><strong>${escapeHtml(formatWeekDayShort(weekDates[idxDate]))}</strong><br>${escapeHtml(date)}</td>
        ${finalCells.join('')}
      </tr>`;
  }).join('');

  const colWidth = 76;
  const tableMinWidth = 120 + times.length * colWidth;

  const tableBodyHtml = `
    <div class="sch-table-scroll">
      <table class="sch-table" style="min-width:${tableMinWidth}px">
        ${thead}
        <tbody>${tbody}</tbody>
      </table>
    </div>`;

  wrap.innerHTML = `
    <div class="sch-week-nav">
      <button type="button" class="sch-week-btn" data-week-nav="prev">← Önceki 7 Gün</button>
      <div class="sch-week-range">${escapeHtml(rangeLabel)}</div>
      <div class="sch-week-actions">
        <button type="button" class="sch-week-btn secondary" data-week-nav="today">Bugün</button>
        <button type="button" class="sch-week-btn" data-week-nav="next">Sonraki 7 Gün →</button>
      </div>
    </div>
    ${tableBodyHtml}`;

  const nav = (dir) => {
    if (dir === 'today') {
      setWeekStart(tableContainerId, new Date());
    } else {
      const offset = dir === 'prev' ? -7 : 7;
      setWeekStart(tableContainerId, addDays(getWeekStart(tableContainerId), offset));
    }
    void renderAppointmentsTable(itemsRaw, tableContainerId);
  };
  wrap.querySelector('[data-week-nav="prev"]')?.addEventListener('click', () => nav('prev'));
  wrap.querySelector('[data-week-nav="next"]')?.addEventListener('click', () => nav('next'));
  wrap.querySelector('[data-week-nav="today"]')?.addEventListener('click', () => nav('today'));
}

function setupViewToggle(listBtnId, tableBtnId, listViewId, tableViewId, tableContainerId) {
  const listBtn   = $(listBtnId);
  const tableBtn  = $(tableBtnId);
  const listView  = $(listViewId);
  const tableView = $(tableViewId);
  if (!listBtn || !tableBtn) return;

  listBtn.addEventListener('click', () => {
    listBtn.classList.add('active');
    tableBtn.classList.remove('active');
    if (listView)  listView.style.display  = 'block';
    if (tableView) tableView.style.display = 'none';
  });

  tableBtn.addEventListener('click', () => {
    tableBtn.classList.add('active');
    listBtn.classList.remove('active');
    if (listView)  listView.style.display  = 'none';
    if (tableView) tableView.style.display = 'block';
    // İlk kez tablo açılıyorsa render et
    const data = tableContainerId === 'all-appointments-table' ? _appointmentsData : _allAppointmentsData;
    void renderAppointmentsTable(data, tableContainerId);
  });
}

async function loadAllAppointments() {
  showSection('all-appointments');
  delete _tableWeekStartByContainer['all-appointments-table-container'];
  const container = $('all-appointments-container');
  if (container) container.innerHTML = '<p class="empty-message">Yükleniyor...</p>';

  const staffFilter = $('all-appointments-staff-filter')?.value || '';
  const startDate   = $('all-appointments-start-date')?.value || '';
  const endDate     = $('all-appointments-end-date')?.value || '';

  const qs = new URLSearchParams();
  qs.set('scope', 'all'); // Tüm Randevular: super_admin tüm personeli görür
  if (staffFilter) qs.set('staff_id', staffFilter);
  if (startDate)   qs.set('start_date', startDate);
  if (endDate)     qs.set('end_date', endDate);
  qs.set('exclude_completed', 'true'); // Tamamlananlar Geçmiş Randevular'a taşındı

  const { ok, data } = await apiCall(`/admin/appointments?${qs.toString()}`, { method: 'GET' });
  if (!ok || !data.success) {
    if (container) container.innerHTML = `<p class="empty-message">Hata: ${escapeHtml(data.message || 'Yüklenemedi')}</p>`;
    return;
  }
  _allAppointmentsData = data.appointments || [];
  renderAppointmentsGrouped('all-appointments-container', _allAppointmentsData);

  // Tabloyu liste ile senkronla: randevuların olduğu haftaya konumlan
  setWeekStart('all-appointments-table-container', pickRelevantWeekStart(_allAppointmentsData));

  const tableView = $('all-appointments-table-view');
  if (tableView && tableView.style.display !== 'none') {
    void renderAppointmentsTable(_allAppointmentsData, 'all-appointments-table-container');
  }
}

async function populateStaffFilter(selectId) {
  const sel = $(selectId);
  if (!sel || sel.options.length > 1) return; // already populated
  const { ok, data } = await apiCall('/admin/staff', { method: 'GET' });
  if (!ok || !data.success) return;
  (data.staff || []).forEach((s) => {
    const opt = document.createElement('option');
    opt.value = s.id;
    opt.textContent = s.name;
    sel.appendChild(opt);
  });
}

async function loadPastAppointments() {
  showSection('past-appointments');
  populateStaffFilter('past-appointments-staff-filter');
  const container = $('past-appointments-container');
  if (container) container.innerHTML = '<p class="empty-message">Yükleniyor...</p>';

  const staffFilter = $('past-appointments-staff-filter')?.value || '';
  const startDate   = $('past-appointments-start-date')?.value || '';
  const endDate     = $('past-appointments-end-date')?.value || '';

  const qs = new URLSearchParams();
  qs.set('scope', 'all'); // Geçmiş Randevular: super_admin tüm personeli görür
  qs.set('status', 'completed');
  if (staffFilter) qs.set('staff_id', staffFilter);
  if (startDate)   qs.set('start_date', startDate);
  if (endDate)     qs.set('end_date', endDate);

  const { ok, data } = await apiCall(`/admin/appointments?${qs.toString()}`, { method: 'GET' });
  if (!ok || !data.success) {
    if (container) container.innerHTML = `<p class="empty-message">Hata: ${escapeHtml(data.message || 'Yüklenemedi')}</p>`;
    return;
  }
  renderPastAppointments('past-appointments-container', data.appointments || []);
}

function renderPastAppointments(containerId, items) {
  const container = $(containerId);
  if (!container) return;
  if (!items || items.length === 0) {
    container.innerHTML = '<p class="empty-message">Tamamlanan randevu yok</p>';
    return;
  }
  container.innerHTML = items.map((a) => {
    const customer = a.customer?.full_name ? a.customer.full_name : `0${a.customer?.phone || '-'}`;
    const artist   = a.staff?.name || '-';
    const tr       = a.tattoo_request || {};
    const price    = parseFloat(a.price || 0);
    const priceRow = price > 0
      ? `<div class="apt-detail-row">
           <span class="apt-detail-icon"><i class="fas fa-tag"></i></span>
           <span class="apt-detail-label">Fiyat:</span>
           <span class="apt-detail-value" style="color:#c9a227;font-weight:700;">${price.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺</span>
         </div>`
      : '';
    return `
      <div class="appointment-card status-completed">
        <div class="apt-card-top">
          <div class="apt-datetime">
            <div class="appointment-date"><i class="fas fa-calendar-alt"></i> ${escapeHtml(a.date)}</div>
            <div class="appointment-time"><i class="fas fa-clock"></i> ${escapeHtml(a.time)}</div>
          </div>
          <span class="status-badge completed">${escapeHtml(statusText('completed'))}</span>
        </div>
        <div class="apt-card-body">
          <div class="apt-detail-row">
            <span class="apt-detail-icon"><i class="fas fa-user"></i></span>
            <span class="apt-detail-label">Müşteri:</span>
            <span class="apt-detail-value">${escapeHtml(customer)}</span>
          </div>
          <div class="apt-detail-row">
            <span class="apt-detail-icon"><i class="fas fa-paint-brush"></i></span>
            <span class="apt-detail-label">Dövmeci:</span>
            <span class="apt-detail-value">${escapeHtml(artist)}</span>
          </div>
          <div class="apt-detail-row">
            <span class="apt-detail-icon"><i class="fas fa-clock"></i></span>
            <span class="apt-detail-label">Süre:</span>
            <span class="apt-detail-value">${a.duration_minutes || 30} dk</span>
          </div>
          ${tr.body_area ? `<div class="apt-detail-row">
            <span class="apt-detail-icon"><i class="fas fa-map-marker-alt"></i></span>
            <span class="apt-detail-label">Bölge:</span>
            <span class="apt-detail-value">${escapeHtml(tr.body_area)}</span>
          </div>` : ''}
          ${tr.size ? `<div class="apt-detail-row">
            <span class="apt-detail-icon"><i class="fas fa-ruler-combined"></i></span>
            <span class="apt-detail-label">Boyut:</span>
            <span class="apt-detail-value">${escapeHtml(tr.size)}</span>
          </div>` : ''}
          ${priceRow}
        </div>
      </div>
    `;
  }).join('');
}

async function loadPending() {
  const container = $('pending-appointments');
  if (!container) return;
  container.innerHTML = '<p class="empty-message">Yükleniyor...</p>';
  const { ok, data } = await apiCall('/admin/appointments?status=pending', { method: 'GET' });
  if (!ok || !data.success) {
    container.innerHTML = `<p class="empty-message">Hata: ${escapeHtml(data.message || 'Yüklenemedi')}</p>`;
    return;
  }
  renderAppointments('pending-appointments', data.appointments || []);
}

async function loadSchedule() {
  const whContainer = $('working-hours-table');
  const toContainer = $('time-off-list');
  if (whContainer) whContainer.innerHTML = '<p class="empty-message">Yükleniyor...</p>';
  if (toContainer) toContainer.innerHTML = '<p class="empty-message">Yükleniyor...</p>';

  const wh = await apiCall('/admin/working-hours', { method: 'GET' });
  if (!wh.ok || !wh.data.success) {
    if (whContainer) whContainer.innerHTML = `<p class="empty-message">Hata: ${escapeHtml(wh.data.message || 'Yüklenemedi')}</p>`;
  } else {
    renderWorkingHours(wh.data.working_hours || []);
  }

  const to = await apiCall('/admin/time-off', { method: 'GET' });
  if (!to.ok || !to.data.success) {
    if (toContainer) toContainer.innerHTML = `<p class="empty-message">Hata: ${escapeHtml(to.data.message || 'Yüklenemedi')}</p>`;
  } else {
    renderTimeOff(to.data.time_off || []);
  }
}

function renderWorkingHours(items) {
  const container = $('working-hours-table');
  if (!container) return;
  const dayNames = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

  // Map by day_of_week
  const byDay = new Map();
  (items || []).forEach((w) => byDay.set(Number(w.day_of_week), w));

  container.innerHTML = dayNames
    .map((name, idx) => {
      const day = idx; // backend uses 0..6
      const w = byDay.get(day) || { day_of_week: day, start_time: '10:00', end_time: '20:00', is_available: true };
      const isOpen = !!w.is_available;
      return `
        <div class="working-hour-row">
          <div class="wh-day">${escapeHtml(name)}</div>
          <div class="wh-toggle">
            <label class="switch" title="Açık/Kapalı">
              <input type="checkbox" data-wh-open="${day}" ${isOpen ? 'checked' : ''} />
              <span class="slider"></span>
            </label>
          </div>
          <div class="wh-times ${isOpen ? '' : 'disabled'}">
            <input type="time" data-wh-start="${day}" value="${escapeHtml(w.start_time || '10:00')}" ${isOpen ? '' : 'disabled'} />
            <span style="color: var(--text-muted);">-</span>
            <input type="time" data-wh-end="${day}" value="${escapeHtml(w.end_time || '20:00')}" ${isOpen ? '' : 'disabled'} />
          </div>
        </div>
      `;
    })
    .join('');

  // Toggle enable/disable time inputs
  container.querySelectorAll('input[data-wh-open]').forEach((chk) => {
    chk.addEventListener('change', () => {
      const day = chk.getAttribute('data-wh-open');
      const start = container.querySelector(`input[data-wh-start="${day}"]`);
      const end = container.querySelector(`input[data-wh-end="${day}"]`);
      const row = chk.closest('.working-hour-row');
      const times = row?.querySelector('.wh-times');
      const open = chk.checked;
      if (start) start.disabled = !open;
      if (end) end.disabled = !open;
      if (times) times.classList.toggle('disabled', !open);
    });
  });
}

function renderTimeOff(items) {
  const container = $('time-off-list');
  if (!container) return;
  if (!items || items.length === 0) {
    container.innerHTML = '<p class="empty-message">İzin günü yok</p>';
    return;
  }
  container.innerHTML = items
    .map((t) => {
      return `
        <div class="appointment-card status-cancelled">
          <div class="appointment-header">
            <div>
              <div class="appointment-date"><i class="fas fa-calendar-alt"></i> ${escapeHtml(t.date)}</div>
              <div class="appointment-time"><i class="fas fa-clock"></i> ${escapeHtml(t.start_time || 'Tüm gün')} ${t.end_time ? `- ${escapeHtml(t.end_time)}` : ''}</div>
            </div>
            <button class="filter-btn secondary" data-timeoff-del="${t.id}"><i class="fas fa-trash"></i> Sil</button>
          </div>
          <div class="appointment-details">
            <div class="detail-row"><i class="fas fa-note-sticky"></i><span class="detail-label">Açıklama</span><span class="detail-value">${escapeHtml(t.reason || '-')}</span></div>
          </div>
        </div>
      `;
    })
    .join('');

  container.querySelectorAll('button[data-timeoff-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-timeoff-del');
      const { ok, data } = await apiCall(`/admin/time-off/${id}`, { method: 'DELETE' });
      if (!ok || !data.success) {
        showToast(data.message || 'Silinemedi', 'error');
        return;
      }
      showToast('Silindi', 'success');
      await loadSchedule();
    });
  });
}

function renderStaff(items) {
  const container = $('staff-list');
  if (!container) return;
  if (!items || items.length === 0) {
    container.innerHTML = '<p class="empty-message">Personel yok</p>';
    return;
  }

  container.innerHTML = items
    .map((s) => {
      const isSuper = s.role === 'super_admin';
      const roleText = isSuper ? 'Super Admin' : 'Personel';
      const phonePretty = formatPhonePretty(s.phone);
      return `
        <div class="staff-card">
          <div class="staff-order-badge">#${escapeHtml(String(s.display_order ?? 0))}</div>
          <div class="staff-avatar">
            ${s.profile_photo ? `<img src="${escapeHtml(s.profile_photo)}" alt="${escapeHtml(s.name)}" />` : '<i class="fas fa-user"></i>'}
          </div>
          <div class="staff-name">${escapeHtml(s.name)}</div>
          <div class="staff-role ${isSuper ? 'super_admin' : ''}">${escapeHtml(roleText)}</div>
          <div class="staff-phone"><i class="fas fa-phone"></i> ${escapeHtml(phonePretty)}</div>

          <div class="staff-order-input-group">
            <label>Sıra:</label>
            <input class="staff-order-input" type="number" min="0" value="${escapeHtml(String(s.display_order ?? 0))}" data-staff-order="${s.id}" />
          </div>

          <div class="staff-icon-actions">
            <button class="icon-btn edit" type="button" title="Düzenle" data-staff-edit="${s.id}">
              <i class="fas fa-pen"></i>
            </button>
            <button class="icon-btn delete" type="button" title="Sil" data-staff-delete="${s.id}">
              <i class="fas fa-trash"></i>
            </button>
          </div>
        </div>
      `;
    })
    .join('');

  // Auto-save order on change (no extra button)
  container.querySelectorAll('input[data-staff-order]').forEach((input) => {
    input.addEventListener('change', async () => {
      const id = input.getAttribute('data-staff-order');
      const display_order = parseInt(input.value || '0', 10);
      const { ok, data } = await apiCall(`/admin/staff/${id}/display-order`, {
        method: 'PATCH',
        body: JSON.stringify({ display_order }),
      });
      if (!ok || !data.success) {
        showToast(data.message || 'Sıra kaydedilemedi', 'error');
        return;
      }
      showToast('Sıra kaydedildi', 'success');
      await loadStaff();
    });
  });

  // Edit
  container.querySelectorAll('button[data-staff-edit]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-staff-edit');
      const current = items.find((x) => String(x.id) === String(id));
      if (!current) return;
      openStaffModal({ mode: 'edit', staff: current });
    });
  });

  // Delete
  container.querySelectorAll('button[data-staff-delete]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-staff-delete');
      const confirmed = await customConfirm('Personeli Sil', 'Bu personeli silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.');
      if (!confirmed) return;
      const { ok, data } = await apiCall(`/admin/staff/${id}?force=true`, { method: 'DELETE' });
      if (!ok || !data.success) {
        showToast(data.message || 'Silinemedi', 'error');
        return;
      }
      showToast('Silindi', 'success');
      await loadStaff();
    });
  });
}

async function loadStaff() {
  const container = $('staff-list');
  if (!container) return;
  container.innerHTML = '<p class="empty-message">Yükleniyor...</p>';
  const { ok, data } = await apiCall('/admin/staff', { method: 'GET' });
  if (!ok || !data.success) {
    container.innerHTML = `<p class="empty-message">Hata: ${escapeHtml(data.message || 'Yüklenemedi')}</p>`;
    return;
  }
  renderStaff(data.staff || []);
}

function fmtMoney(value) {
  const n = Number(value || 0);
  return `${n.toFixed(2)} ₺`;
}

async function loadIncomeReport() {
  const month = $('report-month')?.value || '';
  const year  = $('report-year')?.value  || '';
  const qs    = new URLSearchParams();
  if (month) qs.set('month', month);
  if (year)  qs.set('year',  year);

  const { ok, data } = await apiCall(`/admin/reports/income?${qs.toString()}`, { method: 'GET' });
  if (!ok || !data.success) {
    showToast(data?.message || 'Rapor alınamadı', 'error');
    return;
  }

  // Özet kartları
  const totalEl = $('report-total-income');
  const aptIncomeEl = $('report-appointment-income');
  const countEl = $('report-appointment-count');
  if (totalEl) totalEl.textContent = fmtMoney(data.total_income);
  if (aptIncomeEl) aptIncomeEl.textContent = fmtMoney(data.appointment_income);
  if (countEl) countEl.textContent = String(data.appointment_count || 0);

  const sb = $('service-breakdown');
  if (sb) {
    const durText = data.total_duration_minutes
      ? `Toplam dövme süresi: <strong>${data.total_duration_minutes} dk</strong>`
      : 'Bu dönemde tamamlanmış randevu yok.';
    const manualExtra = data.manual_adjustments_total
      ? `<br>Manuel ayarlamalar (net): <strong>${fmtMoney(data.manual_adjustments_total)}</strong>`
      : '';
    sb.innerHTML = `<p class="empty-message" style="text-align:left;">${durText}${manualExtra}</p>`;
  }

  const revList = $('completed-revenue-list');
  if (revList) {
    const items = data.completed_revenue_items || [];
    if (!items.length) {
      revList.innerHTML = '<p class="empty-message">Bu dönemde tamamlanan randevu geliri yok.</p>';
    } else {
      revList.innerHTML = items.map((item) => `
        <div class="adj-row">
          <div class="adj-info">
            <div class="adj-desc">Randevu #${item.appointment_id} · ${escapeHtml(item.customer_name)}</div>
            <div class="adj-meta">${escapeHtml(item.date)} ${escapeHtml(item.time)} · ${escapeHtml(item.staff_name || '')}</div>
          </div>
          <div class="adj-right">
            <span class="adj-amount" style="color:var(--success, #4caf50);">+${fmtMoney(item.amount)}</span>
          </div>
        </div>
      `).join('');
    }
  }

  // Günlük trend (₺)
  const dt   = $('daily-trend');
  if (dt) {
    const rows = data.daily_trend || [];
    if (!rows.length) {
      dt.innerHTML = '<p class="empty-message">Bu dönemde veri yok.</p>';
    } else {
      dt.innerHTML = rows.map((r) => `
        <div class="trend-row">
          <span class="trend-date">${escapeHtml(r.date)}</span>
          <span class="trend-details">
            <span><i class="fas fa-calendar-check"></i> ${r.count} randevu</span>
            <span><i class="fas fa-money-bill-wave"></i> ${fmtMoney(r.income)}</span>
          </span>
        </div>
      `).join('');
    }
  }

  // Manuel ayarlamalar
  const adjList  = $('adjustments-list');
  const adjTotal = $('adjustments-total');
  const sumBox   = document.querySelector('.adjustments-summary');
  if (adjList) {
    const items = data.manual_adjustments || [];
    if (!items.length) {
      adjList.innerHTML = '<p class="empty-message">Bu dönemde ayarlama yok.</p>';
    } else {
      adjList.innerHTML = items.map((a) => {
        const isIncome = a.type === 'income';
        const sign     = isIncome ? '+' : '-';
        const color    = isIncome ? 'var(--success, #4caf50)' : '#e53935';
        return `
          <div class="adj-row">
            <div class="adj-info">
              <div class="adj-desc">${escapeHtml(a.description)}</div>
              <div class="adj-meta">${escapeHtml(a.date)} · ${escapeHtml(a.created_by_name || 'Admin')}</div>
            </div>
            <div class="adj-right">
              <span class="adj-amount" style="color:${color};">${sign}${fmtMoney(a.amount)}</span>
              <button class="icon-btn delete-adj-btn" data-id="${a.id}" title="Sil">
                <i class="fas fa-trash"></i>
              </button>
            </div>
          </div>
        `;
      }).join('');
      // Silme butonları
      adjList.querySelectorAll('.delete-adj-btn').forEach(btn => {
        btn.addEventListener('click', () => deleteAdjustment(Number(btn.dataset.id)));
      });
    }
  }
  if (adjTotal) adjTotal.textContent = fmtMoney(data.manual_adjustments_total);
  if (sumBox)   sumBox.style.display = 'block';
}

async function deleteAdjustment(id) {
  const confirmed = await customConfirm('Bu ayarlamayı silmek istiyor musunuz?');
  if (!confirmed) return;
  const { ok, data } = await apiCall(`/admin/income-adjustments/${id}`, { method: 'DELETE' });
  if (ok && data.success) {
    showToast('Ayarlama silindi', 'success');
    loadIncomeReport();
  } else {
    showToast(data?.message || 'Silinemedi', 'error');
  }
}

async function submitAdjustment() {
  const amount      = $('adjustment-amount')?.value?.trim();
  const adjType     = $('adjustment-type')?.value || 'income';
  const description = $('adjustment-description')?.value?.trim();
  const adjDate     = $('adjustment-date')?.value || new Date().toISOString().split('T')[0];

  if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
    showToast('Geçerli bir tutar girin', 'error'); return;
  }
  if (!description) {
    showToast('Açıklama zorunlu', 'error'); return;
  }

  const { ok, data } = await apiCall('/admin/income-adjustments', {
    method: 'POST',
    body: JSON.stringify({ amount: Number(amount), type: adjType, description, date: adjDate }),
  });
  if (ok && data.success) {
    showToast('Ayarlama eklendi', 'success');
    // Formu sıfırla
    if ($('adjustment-amount'))      $('adjustment-amount').value = '';
    if ($('adjustment-description')) $('adjustment-description').value = '';
    loadIncomeReport();
  } else {
    showToast(data?.message || 'Eklenemedi', 'error');
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  // Populate report year options dynamically (current year down to -6 years)
  const yearSelect = $('report-year');
  if (yearSelect) {
    const currentYear = new Date().getFullYear();
    yearSelect.innerHTML = '';
    for (let y = currentYear; y >= currentYear - 6; y--) {
      const opt = document.createElement('option');
      opt.value = String(y);
      opt.textContent = String(y);
      yearSelect.appendChild(opt);
    }
  }

  // Login form
  $('login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    $('login-error').textContent = '';
    const phone = ($('login-phone').value || '').trim();
    const password = ($('login-password').value || '').trim();
    await login(phone, password);
  });

  $('logout-btn')?.addEventListener('click', (e) => {
    e.preventDefault();
    logout();
  });

  // Staff modal close
  $('close-staff-modal-btn')?.addEventListener('click', (e) => {
    e.preventDefault();
    closeStaffModal();
  });
  $('staff-modal-overlay')?.addEventListener('click', (e) => {
    if (e.target === $('staff-modal-overlay')) closeStaffModal();
  });

  // Staff modal submit
  $('staff-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    $('staff-error').textContent = '';

    const name = ($('staff-name').value || '').trim();
    const phone = ($('staff-phone').value || '').trim();
    const password = ($('staff-password').value || '').trim();
  const role = (($('staff-role-select')?.value) || $('staff-role').value || 'staff').trim();
  $('staff-role').value = role;

    if (!name || !phone) {
      $('staff-error').textContent = 'Ad ve telefon gerekli';
      return;
    }

    const payload = { name, phone, role };
    if (password) payload.password = password;

    if (staffModalState.mode === 'create' && !password) {
      $('staff-error').textContent = 'Yeni personel için şifre gerekli';
      return;
    }

    const endpoint =
      staffModalState.mode === 'edit'
        ? `/admin/staff/${encodeURIComponent(String(staffModalState.staffId))}`
        : '/admin/staff';

    const method = staffModalState.mode === 'edit' ? 'PUT' : 'POST';

    const { ok, data } = await apiCall(endpoint, {
      method,
      body: JSON.stringify(payload),
    });

    if (!ok || !data.success) {
      $('staff-error').textContent = data.message || 'İşlem başarısız';
      return;
    }

    // If user edited their own profile, update sidebar + localStorage
    try {
      const adminStaffRaw = localStorage.getItem('adminStaff');
      const adminStaff = adminStaffRaw ? JSON.parse(adminStaffRaw) : null;
      if (
        staffModalState.mode === 'edit' &&
        adminStaff &&
        (
          (adminStaff.id !== undefined && String(adminStaff.id) === String(staffModalState.staffId)) ||
          (normalizePhone10(adminStaff.phone) && normalizePhone10(adminStaff.phone) === normalizePhone10(phone))
        )
      ) {
        updateSidebarStaffInfo({ name, phone, role });
      }
    } catch {}

    showToast(staffModalState.mode === 'edit' ? 'Personel güncellendi' : 'Personel eklendi', 'success');
    closeStaffModal();
    await loadStaff();
  });

  // Dashboard shortcut (logo click etc.)
  document.querySelector('.nav-item[data-page="dashboard"]')?.addEventListener('click', async (e) => {
    e.preventDefault();
    await loadDashboard();
  });

  // Filters
  $('filter-btn')?.addEventListener('click', async (e) => {
    e.preventDefault();
    await loadAppointments();
  });
  $('clear-filter-btn')?.addEventListener('click', async (e) => {
    e.preventDefault();
    if ($('filter-status')) $('filter-status').value = '';
    if ($('appointments-start-date')) $('appointments-start-date').value = '';
    if ($('appointments-end-date')) $('appointments-end-date').value = '';
    await loadAppointments();
  });

  // Reports
  $('load-report-btn')?.addEventListener('click', async (e) => {
    e.preventDefault();
    const now = new Date();
    const monthSel = $('report-month');
    const yearSel  = $('report-year');
    if (monthSel && !monthSel.value) monthSel.value = String(now.getMonth() + 1);
    if (yearSel  && !yearSel.value)  yearSel.value  = String(now.getFullYear());
    await loadIncomeReport();
  });

  // Manuel ayarlama ekle — modal aç
  $('add-adjustment-btn')?.addEventListener('click', () => {
    // Bugünün tarihini otomatik set et
    const dateInput = $('adjustment-date');
    if (dateInput && !dateInput.value) {
      dateInput.value = new Date().toISOString().split('T')[0];
    }
    const overlay = $('adjustment-modal-overlay');
    if (overlay) overlay.style.display = 'flex';
  });

  $('close-adjustment-modal-btn')?.addEventListener('click', () => {
    const overlay = $('adjustment-modal-overlay');
    if (overlay) overlay.style.display = 'none';
  });

  $('adjustment-modal-overlay')?.addEventListener('click', (e) => {
    if (e.target === $('adjustment-modal-overlay')) {
      $('adjustment-modal-overlay').style.display = 'none';
    }
  });

  // Adjustment form submit
  $('adjustment-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    await submitAdjustment();
    $('adjustment-modal-overlay').style.display = 'none';
  });

  // Schedule save
  $('save-working-hours-btn')?.addEventListener('click', async () => {
    const payload = [];
    for (let day = 0; day <= 6; day++) {
      const start = document.querySelector(`input[data-wh-start="${day}"]`)?.value || '10:00';
      const end = document.querySelector(`input[data-wh-end="${day}"]`)?.value || '20:00';
      const isAvailable = !!document.querySelector(`input[data-wh-open="${day}"]`)?.checked;
      payload.push({ day_of_week: day, start_time: start, end_time: end, is_available: isAvailable });
    }
    const { ok, data } = await apiCall('/admin/working-hours', {
      method: 'PUT',
      body: JSON.stringify({ working_hours: payload }),
    });
    if (!ok || !data.success) {
      showToast(data.message || 'Kaydedilemedi', 'error');
      return;
    }
    showToast('Kaydedildi', 'success');
    await loadSchedule();
  });

  $('add-time-off-btn')?.addEventListener('click', async () => {
    const timeOffData = await openTimeOffFormModal();
    if (!timeOffData) return;
    const { ok, data } = await apiCall('/admin/time-off', {
      method: 'POST',
      body: JSON.stringify(timeOffData),
    });
    if (!ok || !data.success) {
      showToast(data.message || 'Eklenemedi', 'error');
      return;
    }
    showToast('İzin eklendi', 'success');
    await loadSchedule();
  });

  // Add staff (super admin)
  $('add-staff-btn')?.addEventListener('click', async () => {
    openStaffModal({ mode: 'create' });
  });

  // Nav
  $('open-manual-appointment-btn-dash')?.addEventListener('click', openManualAppointmentModal);
  $('open-manual-appointment-btn-appt')?.addEventListener('click', openManualAppointmentModal);
  $('nav-manual-appointment')?.addEventListener('click', (e) => {
    e.preventDefault();
    document.querySelectorAll('.nav-item').forEach((i) => i.classList.remove('active'));
    e.currentTarget.classList.add('active');
    openManualAppointmentModal();
  });
  $('close-manual-appointment-btn')?.addEventListener('click', closeManualAppointmentModal);
  $('cancel-manual-appointment-btn')?.addEventListener('click', closeManualAppointmentModal);
  $('manual-appointment-overlay')?.addEventListener('click', (e) => {
    if (e.target === $('manual-appointment-overlay')) closeManualAppointmentModal();
  });
  $('manual-appointment-form')?.addEventListener('submit', submitManualAppointment);
  ['manual-appt-date', 'manual-appt-duration', 'manual-appt-staff'].forEach((id) => {
    $(id)?.addEventListener('change', loadManualAppointmentTimeSlots);
  });

  document.querySelectorAll('.nav-item').forEach((item) => {
    if (item.id === 'nav-manual-appointment') return;
    item.addEventListener('click', async (e) => {
      e.preventDefault();
      const page = item.getAttribute('data-page');
      showSection(page);
      if (page === 'dashboard') await loadDashboard();
      if (page === 'appointments') await loadAppointments();
      if (page === 'pending') await loadPending();
      if (page === 'tattoo-requests') await loadTattooRequests();
      if (page === 'offered') await loadOfferedRequests();
      if (page === 'staff') await loadStaff();
      if (page === 'schedule') await loadSchedule();

      // Degraded/disabled sections in tattoo demo build
      if (page === 'reports') {
        // Gelir raporuna girildiğinde her zaman mevcut ay/yılı seç
        const now = new Date();
        const monthSel = $('report-month');
        const yearSel  = $('report-year');
        if (monthSel) monthSel.value = String(now.getMonth() + 1);
        if (yearSel)  yearSel.value  = String(now.getFullYear());
        await loadIncomeReport();
      }
      if (page === 'payment-methods') renderDisabled('section-payment-methods', 'Kaldırıldı', 'Ödeme yöntemleri modülü bu buildde kullanılmıyor.');
      if (page === 'reviews') renderDisabled('section-reviews', 'Kaldırıldı', 'Değerlendirmeler modülü bu buildde kullanılmıyor.');
      if (page === 'api-settings') renderDisabled('section-api-settings', 'Demo modu', 'Wapio entegrasyonu demo için kapalı.');
      if (page === 'visual-settings') renderDisabled('section-visual-settings', 'Demo modu', 'Görsel ayarları demo için kapalı.');
      if (page === 'all-appointments') await loadAllAppointments();
      if (page === 'past-appointments') await loadPastAppointments();
    });
  });

  $('refresh-tattoo-requests-btn')?.addEventListener('click', loadTattooRequests);
  $('tattoo-ref-search-btn')?.addEventListener('click', loadTattooRequests);
  $('tattoo-ref-search')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') loadTattooRequests();
  });
  $('offered-ref-search-btn')?.addEventListener('click', loadOfferedRequests);
  $('offered-ref-search')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') loadOfferedRequests();
  });
  $('refresh-offered-btn')?.addEventListener('click', loadOfferedRequests);

  // View toggle — Randevular
  setupViewToggle('view-list-btn', 'view-table-btn',
    'appointments-list-view', 'appointments-table-view', 'all-appointments-table');

  // View toggle — Tüm Randevular (super admin)
  setupViewToggle('all-view-list-btn', 'all-view-table-btn',
    'all-appointments-list-view', 'all-appointments-table-view', 'all-appointments-table-container');

  // Tüm Randevular filtre butonu
  $('load-all-appointments-btn')?.addEventListener('click', loadAllAppointments);
  $('reset-all-appointments-btn')?.addEventListener('click', () => {
    const s = $('all-appointments-start-date'); if (s) s.value = '';
    const e = $('all-appointments-end-date');   if (e) e.value = '';
    const sf = $('all-appointments-staff-filter'); if (sf) sf.value = '';
    Object.keys(_scheduleRangeCache).forEach((k) => delete _scheduleRangeCache[k]);
    loadAllAppointments();
  });
  $('all-appointments-staff-filter')?.addEventListener('change', () => {
    Object.keys(_scheduleRangeCache).forEach((k) => delete _scheduleRangeCache[k]);
    const tableView = $('all-appointments-table-view');
    if (tableView && tableView.style.display !== 'none') {
      void renderAppointmentsTable(_allAppointmentsData, 'all-appointments-table-container');
    }
  });

  // Geçmiş Randevular filtre butonları
  $('load-past-appointments-btn')?.addEventListener('click', loadPastAppointments);
  $('reset-past-appointments-btn')?.addEventListener('click', () => {
    const s = $('past-appointments-start-date'); if (s) s.value = '';
    const e = $('past-appointments-end-date');   if (e) e.value = '';
    const sf = $('past-appointments-staff-filter'); if (sf) sf.value = '';
    loadPastAppointments();
  });

  // Token varsa backend'e doğrulat; geçersiz/süresi dolmuşsa direkt login ekranı
  const token = localStorage.getItem('adminToken');
  const staff = localStorage.getItem('adminStaff');
  if (token && staff) {
    try {
      const s = JSON.parse(staff);
      // Backend'e hafif bir istek atarak token'ın hâlâ geçerli olup olmadığını kontrol et
      const res = await fetch(`${API_BASE}/admin/tattoo-requests?limit=1`, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      if (res.status === 401) {
        // Token geçersiz — temizle ve login ekranını göster
        localStorage.removeItem('adminToken');
        localStorage.removeItem('adminStaff');
        setPage(false);
        return;
      }
      $('user-name').textContent = s.name || '-';
      $('user-role').textContent = roleLabel(s.role);
      setSuperAdminVisibility(s.role === 'super_admin');
      setPage(true);
      startInactivityWatcher();
      await loadDashboard();
      return;
    } catch {}
  }

  setPage(false);
});

// =========================
// MOBILE SIDEBAR (hamburger)
// =========================

function toggleSidebar() {
  const sidebar = document.querySelector('.sidebar');
  const overlay = $('sidebar-overlay');
  const hamburger = $('hamburger-btn');
  if (!sidebar || !overlay || !hamburger) return;
  sidebar.classList.toggle('active');
  overlay.classList.toggle('active');
  hamburger.classList.toggle('active');
}

$('hamburger-btn')?.addEventListener('click', (e) => {
  e.preventDefault();
  toggleSidebar();
});

$('sidebar-overlay')?.addEventListener('click', (e) => {
  e.preventDefault();
  toggleSidebar();
});


// =========================
// ÜST MENÜ: "Diğer" açılır menüsü (admin-v2)
// =========================
(function initNavMore() {
  const wrap = document.getElementById('nav-more');
  const btn = document.getElementById('nav-more-btn');
  if (!wrap || !btn) return;

  const setOpen = (open) => {
    wrap.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  const syncActive = () => {
    wrap.classList.toggle('has-active', !!wrap.querySelector('.nav-item.active'));
  };

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(!wrap.classList.contains('open'));
  });
  document.addEventListener('click', (e) => {
    if (!wrap.contains(e.target) || e.target.closest('.nav-item')) setOpen(false);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });

  new MutationObserver(syncActive).observe(wrap, { subtree: true, attributes: true, attributeFilter: ['class'] });
  syncActive();
})();

// Mobil üst menü: aktif sekmeyi yatay kaydırmada görünür tut
(function keepActiveNavVisible() {
  const nav = document.querySelector('.sidebar-nav');
  if (!nav) return;
  const reveal = () => {
    if (window.innerWidth > 768) return;
    const a = nav.querySelector('.nav-item.active');
    if (!a) return;
    const target = a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2;
    nav.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
  };
  new MutationObserver(reveal).observe(nav, { subtree: true, attributes: true, attributeFilter: ['class'] });
})();
