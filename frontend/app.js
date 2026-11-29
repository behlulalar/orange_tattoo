// Tattoo booking flow (static frontend)
// Tel -> Code -> Artist -> Tattoo details -> Request created

function getApiBaseUrl() {
  const stored = localStorage.getItem('API_BASE_URL');
  if (stored) return stored.replace(/\/$/, '');

  // Local dev fallback: frontend served from a static server (e.g. :8000) and backend on :3000
  const isLocal =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';
  const isLikelyStaticPort =
    window.location.port && window.location.port !== '3000';

  if (isLocal && isLikelyStaticPort) return 'http://127.0.0.1:3000';
  return ''; // production (reverse proxy) or same-origin
}

const API_BASE_URL = getApiBaseUrl();

// =============================================
// SPLASH / LOADING SCREEN
// =============================================
document.addEventListener('DOMContentLoaded', () => {
  const splash = document.getElementById('splash-screen');

  // Reveal app after a short premium splash
  const reveal = () => {
    document.body.classList.add('app-ready');
    if (splash) splash.classList.add('hide');
    // Remove from layout after transition ends
    setTimeout(() => {
      if (splash) splash.style.display = 'none';
    }, 650);
  };

  // If splash element missing, just reveal immediately
  if (!splash) {
    document.body.classList.add('app-ready');
    return;
  }

  // Match sefa_web LoadingScreen timings (reveal ends ~2.8s) + short hold + fade out
  requestAnimationFrame(() => splash.classList.add('show'));
  setTimeout(reveal, 3400);
});

// =============================================
// HAMBURGER MENU (customer booking sidebar)
// =============================================
const hamburgerBtn = document.getElementById('hamburger-btn');
const sidebarOverlay = document.getElementById('sidebar-overlay');
const sidebar = document.getElementById('sidebar');
const sidebarClose = document.getElementById('sidebar-close');

function openSidebar() {
  sidebar?.classList.add('active');
  sidebarOverlay?.classList.add('active');
  hamburgerBtn?.classList.add('active');
}

function closeSidebar() {
  sidebar?.classList.remove('active');
  sidebarOverlay?.classList.remove('active');
  hamburgerBtn?.classList.remove('active');
}

hamburgerBtn?.addEventListener('click', (e) => {
  e.preventDefault();
  openSidebar();
});

sidebarOverlay?.addEventListener('click', (e) => {
  e.preventDefault();
  closeSidebar();
});

sidebarClose?.addEventListener('click', (e) => {
  e.preventDefault();
  closeSidebar();
});

// Elements: phone + verify
const phoneInput = document.getElementById('phone');
const phoneForm = document.getElementById('phone-form');
const phoneCheckBtn = document.getElementById('phone-check-btn');

const verifyOverlay = document.getElementById('verify-overlay');
const verifyForm = document.getElementById('verify-form');
const codeInput = document.getElementById('code');
const timerDisplay = document.getElementById('timer');
const countdownTimer = document.getElementById('countdown-timer');
const resendBtn = document.getElementById('resend-btn');
const verifyError = document.getElementById('verify-error');

/** Tek satırlı OTP alanı (görseldeki gibi aralıklı rakamlar) */
function setupOtpBoxes(containerEl, hiddenInputEl) {
  if (!containerEl || !hiddenInputEl) {
    return { clearOtp: () => {}, focusFirst: () => {} };
  }

  const otpInput = containerEl.querySelector('.otp-field-visible, .otp-field');
  const cells = [...containerEl.querySelectorAll('.otp-cell')];
  if (!otpInput) {
    return { clearOtp: () => {}, focusFirst: () => {} };
  }

  const render = (raw) => {
    const value = String(raw || '').replace(/\D/g, '').slice(0, 6);
    otpInput.value = value;
    hiddenInputEl.value = value;
    if (cells.length === 6) {
      cells.forEach((cell, i) => {
        cell.textContent = value[i] || '';
        cell.classList.toggle('filled', !!value[i]);
        cell.classList.toggle('active', i === value.length && value.length < 6);
      });
    }
    containerEl.classList.toggle('is-complete', value.length === 6);
    return value;
  };

  const clearOtp = () => {
    render('');
    containerEl.classList.remove('is-focused');
  };

  const focusInput = () => {
    otpInput.focus({ preventScroll: true });
    containerEl.classList.add('is-focused');
  };

  const syncFromField = () => render(otpInput.value);

  otpInput.addEventListener('input', syncFromField);
  otpInput.addEventListener('change', syncFromField);

  otpInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && otpInput.value.length === 6) {
      const form = containerEl.closest('form');
      if (form) form.requestSubmit();
    }
  });

  otpInput.addEventListener('paste', (e) => {
    e.preventDefault();
    const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    render(pasted);
  });

  otpInput.addEventListener('focus', () => containerEl.classList.add('is-focused'));
  otpInput.addEventListener('blur', () => containerEl.classList.remove('is-focused'));

  /* iOS SMS otomatik doldurma */
  otpInput.addEventListener('animationstart', (e) => {
    if (e.animationName === 'otp-autofill') syncFromField();
  });

  return { clearOtp, focusFirst: focusInput };
}

const verifyOtpApi = setupOtpBoxes(
  document.getElementById('verify-otp-boxes'),
  codeInput
);

const phoneSection = document.querySelector('.step-content');
const welcomeOverlay = document.getElementById('welcome-overlay');
const welcomeName = document.getElementById('welcome-name');
const welcomeContinueBtn = document.getElementById('welcome-continue-btn');
const successOverlay = document.getElementById('success-overlay');
const successTitle = document.getElementById('success-title');
const successMessage = document.getElementById('success-message');
const successOkBtn = document.getElementById('success-ok-btn');

// Stepper
const steps = document.querySelectorAll('.step');
function updateStepper(stepNumber) {
  // 2. adımdan itibaren arka plan videosu soluklaşır (videodaki ORANGE yazısı içerikle çakışmasın)
  document.body.classList.toggle('flow-deep', stepNumber >= 2);
  steps.forEach((step, index) => {
    step.classList.remove('active', 'completed');
    if (index + 1 < stepNumber) step.classList.add('completed');
    else if (index + 1 === stepNumber) step.classList.add('active');
  });
}

// Artist selection
const artistSection = document.getElementById('artist-section');
const artistCards = document.getElementById('artist-cards');
const artistContinueBtn = document.getElementById('artist-continue-btn');

// Customer info
const customerInfoSection = document.getElementById('customer-info-section');
const customerInfoForm = document.getElementById('customer-info-form');
const customerNameInput = document.getElementById('customer-name');
const customerSurnameInput = document.getElementById('customer-surname');
const customerInfoError = document.getElementById('customer-info-error');

// Tattoo config (style + region)
const tattooConfigSection = document.getElementById('tattoo-config-section');
const styleButtonsEl = document.getElementById('style-buttons');
const regionButtonsEl = document.getElementById('region-buttons');
const bodyZonesEl = document.getElementById('body-zones');
const selectedRegionLabelEl = document.getElementById('selected-region-label');
const configSizePanel = document.getElementById('config-size-panel');
const configSizeButtonsEl = document.getElementById('config-size-buttons');
const configFormPanel = document.getElementById('tattoo-config-form-panel');
const tattooConfigError = document.getElementById('tattoo-config-error');
const tattooConfigBackBtn = document.getElementById('tattoo-config-back-btn');
const tattooConfigContinueBtn = document.getElementById('tattoo-config-continue-btn');
const tattooConfigUndecidedBtn = document.getElementById('tattoo-config-undecided-btn');
const tattooConfigConsultationBtn = document.getElementById('tattoo-config-consultation-btn');

// State
let savedPhone = '';
let countdownInterval = null;
let savedArtistId = null;
let savedArtistPhone = '';
let savedArtistName = '';
let tattooConfigMeta = null;
let savedTattooStyle = '';
let savedBodyRegion = '';
let savedConfigSize = '';
let savedConfigUndecided = false;

const TATTOO_SIZES = [
  { value: 'Minimal (2–5 cm)', label: 'Minimal (2–5 cm)' },
  { value: 'Küçük - Orta (5–10 cm)', label: 'Küçük - Orta (5–10 cm)' },
  { value: 'Orta (10–20 cm)', label: 'Orta (10–20 cm)' },
  { value: 'Büyük (20 cm ve üzeri)', label: 'Büyük (20 cm ve üzeri)' },
  { value: 'Tam Bölge (Sleeve/Back)', label: 'Tam Bölge (Sleeve/Back)' },
];

const TATTOO_STYLES_STATIC = [
  { id: 'old_school', label: 'Old School / Traditional' },
  { id: 'neo_traditional', label: 'Neo-Traditional' },
  { id: 'realism', label: 'Realism' },
  { id: 'fine_line', label: 'Fine Line / Minimalist' },
  { id: 'geometric', label: 'Geometric' },
  { id: 'watercolor', label: 'Watercolor' },
  { id: 'irezumi', label: 'Irezumi' },
  { id: 'blackwork', label: 'Blackwork' },
  { id: 'tribal', label: 'Tribal' },
  { id: 'trash_polka', label: 'Trash Polka' },
];

/** SVG hit areas — sade, üst üste binmeyen bölgeler (viewBox 0 0 200 400) */
// Silüet: kesintisiz birleşen bölgeler (komşu bölgeler aynı köşe noktalarını paylaşır).
// Sol taraf elle çizilir, sağ taraf mirror() ile aynalanır.
const mirror = (pts) => pts.map(([x, y]) => [200 - x, y]);
const poly = (pts) => 'M' + pts.map(([x, y]) => `${x},${y}`).join(' L') + ' Z';
const pair = (pts) => poly(pts) + ' ' + poly(mirror(pts));
const BODY_ZONE_PATHS = {
  head: 'M83,26 a17,21 0 1,1 34,0 a17,21 0 1,1 -34,0',
  neck: poly([[93, 46], [107, 46], [111, 66], [89, 66]]),
  chest: poly([[89, 66], [111, 66], [126, 84], [126, 104], [74, 104], [74, 84]]),
  ribs: pair([[74, 104], [88, 104], [88, 134], [78, 134]]),
  stomach: poly([[88, 104], [112, 104], [112, 134], [122, 134], [121, 160], [79, 160], [78, 134], [88, 134]]),
  back_upper: poly([[89, 66], [111, 66], [126, 84], [126, 112], [74, 112], [74, 84]]),
  back_lower: poly([[74, 112], [126, 112], [121, 160], [79, 160]]),
  shoulder: pair([[89, 66], [60, 68], [44, 84], [43, 100], [66, 100], [74, 92], [74, 84]]),
  upper_arm: pair([[43, 100], [66, 100], [63, 160], [39, 160]]),
  forearm: pair([[39, 160], [63, 160], [60, 222], [34, 222]]),
  wrist: pair([[34, 222], [60, 222], [58, 244], [33, 244]]),
  hand: pair([[33, 244], [58, 244], [55, 278], [31, 278]]),
  thigh: pair([[79, 160], [100, 160], [97, 244], [70, 244]]),
  knee: pair([[70, 244], [97, 244], [96, 274], [68, 274]]),
  calf: pair([[68, 274], [96, 274], [93, 340], [73, 340]]),
  ankle: pair([[73, 340], [93, 340], [92, 366], [74, 366]]),
  foot: pair([[74, 366], [92, 366], [94, 388], [64, 388]]),
};

// Ön / arka görünüm: sadece tek yüzde olan bölgeler
const BODY_VIEW_ONLY = {
  chest: 'front', ribs: 'front', stomach: 'front',
  back_upper: 'back', back_lower: 'back',
};
const bodySvgEl = document.getElementById('body-silhouette');
const bodyViewBtns = document.querySelectorAll('.body-view-btn');
function setBodyView(view) {
  if (bodySvgEl) bodySvgEl.dataset.view = view;
  bodyViewBtns.forEach((b) => {
    const on = b.dataset.view === view;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}
bodyViewBtns.forEach((b) => b.addEventListener('click', () => setBodyView(b.dataset.view)));

function painTierClass(pain) {
  const p = Number(pain) || 5;
  if (p <= 3) return 'pain-tier-low';
  if (p <= 6) return 'pain-tier-mid';
  return 'pain-tier-high';
}

function painLevelLabel(pain) {
  const p = Number(pain) || 5;
  if (p <= 3) return 'Az acı';
  if (p <= 6) return 'Orta acı';
  return 'Yüksek acı';
}

async function loadTattooConfigMeta() {
  if (tattooConfigMeta) return tattooConfigMeta;
  const { ok, data } = await api('/api/tattoo-config', { method: 'GET' });
  if (ok && data.success) {
    tattooConfigMeta = data;
    return data;
  }
  tattooConfigMeta = {
    styles: TATTOO_STYLES_STATIC.map((s) => ({ ...s })),
    regions: [
      { id: 'head', label: 'Baş / ense', pain: 8 },
      { id: 'neck', label: 'Boyun', pain: 7 },
      { id: 'chest', label: 'Göğüs', pain: 6 },
      { id: 'ribs', label: 'Kaburga', pain: 9 },
      { id: 'stomach', label: 'Karın', pain: 7 },
      { id: 'back_upper', label: 'Üst sırt', pain: 5 },
      { id: 'back_lower', label: 'Alt sırt / bel', pain: 6 },
      { id: 'shoulder', label: 'Omuz', pain: 5 },
      { id: 'upper_arm', label: 'Üst kol', pain: 4 },
      { id: 'forearm', label: 'Ön kol', pain: 3 },
      { id: 'wrist', label: 'Bilek', pain: 4 },
      { id: 'hand', label: 'El / parmak', pain: 7 },
      { id: 'thigh', label: 'Uyluk', pain: 5 },
      { id: 'knee', label: 'Diz', pain: 8 },
      { id: 'calf', label: 'Baldır', pain: 4 },
      { id: 'ankle', label: 'Ayak bileği', pain: 5 },
      { id: 'foot', label: 'Ayak üstü', pain: 6 },
    ],
  };
  return tattooConfigMeta;
}

function getRegionMeta(regionId) {
  const regions = tattooConfigMeta?.regions || [];
  return regions.find((r) => r.id === regionId) || null;
}

function getStyleMeta(styleId) {
  const styles = tattooConfigMeta?.styles || TATTOO_STYLES_STATIC;
  return styles.find((s) => s.id === styleId) || null;
}

function buildStyleButtons() {
  if (!styleButtonsEl) return;
  const styles = tattooConfigMeta?.styles || TATTOO_STYLES_STATIC;
  styleButtonsEl.innerHTML = '';
  styles.forEach((style) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'style-btn';
    btn.dataset.styleId = style.id;
    btn.textContent = style.label;
    btn.addEventListener('click', () => selectTattooStyle(style.id));
    styleButtonsEl.appendChild(btn);
  });
}

function buildRegionButtons() {
  if (!regionButtonsEl) return;
  const regions = tattooConfigMeta?.regions || [];
  regionButtonsEl.innerHTML = '';
  regions.forEach((region) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `region-btn ${painTierClass(region.pain)}`;
    btn.dataset.regionId = region.id;
    btn.innerHTML = `<span class="region-btn-dot" aria-hidden="true"></span><span class="region-btn-label">${escapeHtml(region.label)}</span>`;
    btn.addEventListener('click', () => selectBodyRegion(region.id));
    regionButtonsEl.appendChild(btn);
  });
}

function buildSizeButtons() {
  if (!configSizeButtonsEl) return;
  configSizeButtonsEl.innerHTML = '';
  TATTOO_SIZES.forEach((sz) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'size-btn';
    btn.dataset.sizeValue = sz.value;
    btn.textContent = sz.label;
    btn.addEventListener('click', () => selectConfigSize(sz.value));
    configSizeButtonsEl.appendChild(btn);
  });
}

function buildBodyZones() {
  if (!bodyZonesEl) return;
  bodyZonesEl.innerHTML = '';
  const regions = tattooConfigMeta?.regions || [];
  regions.forEach((region) => {
    const d = BODY_ZONE_PATHS[region.id];
    if (!d) return;
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    path.setAttribute('class', `body-zone ${painTierClass(region.pain)}`);
    path.dataset.regionId = region.id;
    path.dataset.view = BODY_VIEW_ONLY[region.id] || 'both';
    path.setAttribute('title', `${region.label} — ${painLevelLabel(region.pain)}`);
    path.addEventListener('mouseenter', () => {
      document.querySelectorAll('.body-zone').forEach((z) => {
        z.classList.toggle('zone-hover', z.dataset.regionId === region.id);
      });
      updateSelectedRegionLabel(region.id, true);
    });
    path.addEventListener('mouseleave', () => {
      document.querySelectorAll('.body-zone').forEach((z) => z.classList.remove('zone-hover'));
      updateSelectedRegionLabel(savedBodyRegion, false);
    });
    path.addEventListener('click', () => selectBodyRegion(region.id));
    bodyZonesEl.appendChild(path);
  });
}

function updateSelectedRegionLabel(regionId, isHoverOnly = false) {
  if (!selectedRegionLabelEl) return;
  const id = regionId || savedBodyRegion;
  if (!id) {
    selectedRegionLabelEl.textContent = 'Bölge seçilmedi';
    selectedRegionLabelEl.classList.add('is-empty');
    return;
  }
  const meta = getRegionMeta(id);
  if (!meta) return;
  selectedRegionLabelEl.classList.remove('is-empty');
  const pain = meta.pain ?? 5;
  const prefix = isHoverOnly && id !== savedBodyRegion ? 'Önizleme: ' : 'Seçili: ';
  selectedRegionLabelEl.textContent = `${prefix}${meta.label} · ${painLevelLabel(pain)} (${pain}/10)`;
}

function syncConfigSelectionUI() {
  document.querySelectorAll('.style-btn').forEach((b) => {
    b.classList.toggle('selected', b.dataset.styleId === savedTattooStyle);
  });
  document.querySelectorAll('.region-btn').forEach((b) => {
    b.classList.toggle('selected', b.dataset.regionId === savedBodyRegion);
  });
  document.querySelectorAll('.body-zone').forEach((z) => {
    z.classList.toggle('zone-selected', z.dataset.regionId === savedBodyRegion);
  });
  document.querySelectorAll('.size-btn').forEach((b) => {
    b.classList.toggle('selected', b.dataset.sizeValue === savedConfigSize);
  });
  updateSelectedRegionLabel(savedBodyRegion);
  if (configSizePanel) {
    configSizePanel.style.display = savedBodyRegion && !savedConfigUndecided ? 'block' : 'none';
  }
  updateConfigContinueState();
}

function selectTattooStyle(styleId) {
  savedConfigUndecided = false;
  savedTattooStyle = styleId;
  syncConfigSelectionUI();
}

function selectBodyRegion(regionId) {
  savedConfigUndecided = false;
  savedBodyRegion = regionId;
  if (BODY_VIEW_ONLY[regionId]) setBodyView(BODY_VIEW_ONLY[regionId]);
  syncConfigSelectionUI();
}

function selectConfigSize(sizeValue) {
  savedConfigSize = sizeValue;
  syncConfigSelectionUI();
}

function updateConfigContinueState() {
  const ready = !!(savedTattooStyle && savedBodyRegion && savedConfigSize);
  if (tattooConfigContinueBtn) tattooConfigContinueBtn.disabled = !ready;
}

async function initTattooConfigStep() {
  showInlineError(tattooConfigError, '');
  savedConfigUndecided = false;
  await loadTattooConfigMeta();
  buildStyleButtons();
  buildRegionButtons();
  buildSizeButtons();
  buildBodyZones();
  syncConfigSelectionUI();
}

function isValidPhone(value) {
  return /^[0-9]{10}$/.test(value);
}

function showInlineError(el, message) {
  if (!el) return;
  el.textContent = message;
  el.style.display = message ? 'block' : 'none';
}

function showVerifyError(message) {
  if (!verifyError) return;
  verifyError.textContent = message;
  setTimeout(() => (verifyError.textContent = ''), 3000);
}

const successRefBlock = document.getElementById('success-ref-block');
const successRefCode = document.getElementById('success-ref-code');
const successRefCopyBtn = document.getElementById('success-ref-copy-btn');
const successWhatsappBlock = document.getElementById('success-whatsapp-block');
const successWhatsappBtn = document.getElementById('success-whatsapp-btn');
const successWhatsappHint = document.getElementById('success-whatsapp-hint');
let successRefCopyHandler = null;

function hideSuccessRefBlock() {
  if (successRefBlock) successRefBlock.style.display = 'none';
  if (successRefCopyBtn && successRefCopyHandler) {
    successRefCopyBtn.removeEventListener('click', successRefCopyHandler);
    successRefCopyHandler = null;
  }
}

function hideSuccessWhatsappBlock() {
  if (successWhatsappBlock) successWhatsappBlock.style.display = 'none';
  if (successWhatsappBtn) successWhatsappBtn.removeAttribute('href');
}

function phoneToWhatsAppIntl(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('90') && digits.length === 12) return digits;
  if (digits.startsWith('0') && digits.length === 11) return `90${digits.slice(1)}`;
  if (digits.length === 10) return `90${digits}`;
  if (digits.length >= 11) return digits;
  return null;
}

function buildArtistWhatsAppUrl(phone, message) {
  const intl = phoneToWhatsAppIntl(phone);
  if (!intl || !message) return null;
  return `https://wa.me/${intl}?text=${encodeURIComponent(message)}`;
}

function appendRefAndArtist(lines, ref, artistName) {
  if (ref) lines.push(`Referans No: ${ref}`);
  if (artistName) lines.push(`Sanatçı: ${artistName}`);
}

function buildTattooRequestWhatsAppHint(summary = {}) {
  if (summary.preConsultation) {
    return 'Ön görüşme talebiniz için sanatçıya WhatsApp üzerinden ulaşabilirsiniz. Mesaj kutusu otomatik doldurulur; önce bu mesajı gönderin, ardından uygun zamanlarınızı veya sorularınızı yazabilirsiniz.';
  }
  if (summary.undecided) {
    return 'Henüz karar vermediğiniz talep için sanatçıya WhatsApp üzerinden ulaşabilirsiniz. Mesaj kutusu otomatik doldurulur; önce bu mesajı gönderin, ardından fikirlerinizi veya referanslarınızı paylaşabilirsiniz.';
  }
  return 'Referans görseliniz veya aklınızda bir tasarım varsa sanatçıya WhatsApp üzerinden ulaşabilirsiniz. Mesaj kutusu otomatik doldurulur; önce bu mesajı gönderin, ardından görsel veya notunuzu ekleyebilirsiniz.';
}

function buildTattooRequestWhatsAppMessage(ref, summary = {}) {
  const artistName = summary.artistName || '';

  if (summary.preConsultation) {
    const lines = [
      'Merhaba,',
      '',
      'Ön görüşme talep ettim.',
      '',
    ];
    appendRefAndArtist(lines, ref, artistName);
    lines.push(
      '',
      'Randevu planlamak ve dövme süreci hakkında bilgi almak istiyorum.',
      'Lütfen bu mesajı gönderdikten sonra uygun olduğunuz zamanları veya sorularınızı yazabilirsiniz.'
    );
    return lines.join('\n');
  }

  if (summary.undecided) {
    const lines = [
      'Merhaba,',
      '',
      'Dövme talebi oluşturdum; tarz, bölge ve boyutu henüz belirlemedim.',
      '',
    ];
    appendRefAndArtist(lines, ref, artistName);
    lines.push(
      '',
      'Birlikte seçenekleri konuşmak ve yönlendirme almak istiyorum.',
      'Lütfen bu mesajı gönderdikten sonra varsa referans görsellerinizi veya fikirlerinizi paylaşabilirsiniz.'
    );
    return lines.join('\n');
  }

  const lines = ['Merhaba,', '', 'Dövme talebi oluşturdum.', ''];
  appendRefAndArtist(lines, ref, artistName);
  if (summary.styleLabel) lines.push(`Tarz: ${summary.styleLabel}`);
  if (summary.regionLabel) lines.push(`Bölge: ${summary.regionLabel}`);
  if (summary.size) lines.push(`Boyut: ${summary.size}`);
  lines.push(
    '',
    'Referans görselim veya aklımdaki tasarım var; paylaşmak istiyorum.',
    'Lütfen bu mesajı gönderdikten sonra görsel veya notlarımı ekleyeceğim.'
  );
  return lines.join('\n');
}

function showSuccess(title, message, callback = null) {
  hideSuccessRefBlock();
  hideSuccessWhatsappBlock();
  successTitle.textContent = title;
  successMessage.textContent = message;
  successOverlay.style.display = 'flex';
  successOkBtn.onclick = () => {
    successOverlay.style.display = 'none';
    hideSuccessRefBlock();
    hideSuccessWhatsappBlock();
    if (callback) callback();
  };
}

function showTattooRequestSuccess(data, defaultMessage, onClose = null, whatsappContext = null) {
  const ref = data?.reference_number;
  successTitle.textContent = 'Talebiniz Alındı';
  hideSuccessWhatsappBlock();

  const summary = whatsappContext?.summary || {};

  if (ref && successRefBlock && successRefCode) {
    successRefCode.textContent = ref;
    successRefBlock.style.display = 'flex';
    if (summary.preConsultation) {
      successMessage.textContent = 'Ön görüşme talebiniz alındı. Dövmeci sizinle iletişime geçecek.';
    } else if (summary.undecided) {
      successMessage.textContent = 'Talebiniz alındı. Dövmeci sizinle iletişime geçip birlikte planlama yapacak.';
    } else {
      successMessage.textContent = 'Dövmeci inceleyince size randevu linki gönderilecek.';
    }

    if (successRefCopyBtn) {
      successRefCopyHandler = async () => {
        try {
          await navigator.clipboard.writeText(ref);
          successRefCopyBtn.innerHTML = '<i class="fas fa-check"></i> Kopyalandı!';
          successRefCopyBtn.classList.add('copied');
          setTimeout(() => {
            successRefCopyBtn.innerHTML = '<i class="fas fa-copy"></i> Numarayı Kopyala';
            successRefCopyBtn.classList.remove('copied');
          }, 2200);
        } catch {
          successRefCopyBtn.innerHTML = '<i class="fas fa-copy"></i> Kopyalanamadı';
        }
      };
      successRefCopyBtn.addEventListener('click', successRefCopyHandler);
    }
  } else {
    hideSuccessRefBlock();
    successMessage.textContent = data?.message || defaultMessage;
  }

  const ctx = whatsappContext || {};
  const waSummary = ctx.summary || summary;
  const waMessage = buildTattooRequestWhatsAppMessage(ref, waSummary);
  const waUrl = buildArtistWhatsAppUrl(ctx.artistPhone, waMessage);
  if (waUrl && successWhatsappBlock && successWhatsappBtn) {
    successWhatsappBtn.href = waUrl;
    if (successWhatsappHint) {
      successWhatsappHint.textContent = buildTattooRequestWhatsAppHint(waSummary);
    }
    successWhatsappBlock.style.display = 'block';
  }

  successOverlay.style.display = 'flex';
  successOkBtn.onclick = () => {
    successOverlay.style.display = 'none';
    hideSuccessRefBlock();
    hideSuccessWhatsappBlock();
    if (onClose) onClose();
  };
}

function updateTimerDisplay(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  timerDisplay.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
}

function startCountdown(seconds) {
  let remaining = seconds;
  if (countdownInterval) clearInterval(countdownInterval);
  countdownTimer.className = '';
  resendBtn.style.display = 'none';
  updateTimerDisplay(remaining);

  countdownInterval = setInterval(() => {
    remaining--;
    updateTimerDisplay(remaining);
    if (remaining <= 30 && remaining > 0) countdownTimer.className = 'warning';
    if (remaining <= 0) {
      clearInterval(countdownInterval);
      countdownTimer.className = 'expired';
      timerDisplay.textContent = 'Süre doldu!';
      resendBtn.style.display = 'inline-block';
    }
  }, 1000);
}

async function api(path, options = {}) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

phoneCheckBtn?.addEventListener('click', () => {
  phoneForm.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
});

phoneForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const value = (phoneInput.value || '').trim();

  if (!isValidPhone(value)) {
    showInlineError(document.getElementById('phone-form-error'), 'Lütfen geçerli bir telefon numarası girin.');
    return;
  }

  showInlineError(document.getElementById('phone-form-error'), '');

  const { ok, data } = await api('/api/send-code', {
    method: 'POST',
    body: JSON.stringify({ phone: value }),
  });

  if (!ok || !data.success) {
    showInlineError(document.getElementById('phone-form-error'), data.message || 'Kod gönderilemedi');
    return;
  }

  savedPhone = value;
  verifyOverlay.style.display = 'flex';
  startCountdown(120);
  verifyOtpApi.clearOtp();
  verifyOtpApi.focusFirst();
});

verifyForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const code = (codeInput.value || '').trim();
  if (!code || code.length !== 6) {
    showVerifyError('Lütfen 6 haneli doğrulama kodunu girin.');
    return;
  }

  const { ok, data } = await api('/api/verify-code', {
    method: 'POST',
    body: JSON.stringify({ phone: savedPhone, code }),
  });

  if (!ok || !data.success) {
    showVerifyError(data.message || 'Doğrulama başarısız');
    return;
  }

  clearInterval(countdownInterval);
  verifyOverlay.style.display = 'none';
  phoneSection.style.display = 'none';

  const customer = data.customer || null;
  const hasName = !!(customer && (customer.name || '').trim());
  const hasSurname = !!(customer && (customer.surname || '').trim());

  if (hasName || hasSurname) {
    updateStepper(3);
    if (welcomeName) welcomeName.textContent = `Hoş geldiniz, ${(customer.name || '').trim()} ${(customer.surname || '').trim()}`.trim();
    if (welcomeOverlay) welcomeOverlay.style.display = 'flex';
  } else {
    updateStepper(2);
    if (customerInfoSection) customerInfoSection.style.display = 'block';
    if (customerNameInput) customerNameInput.focus();
  }
});

welcomeContinueBtn?.addEventListener('click', async () => {
  if (welcomeOverlay) welcomeOverlay.style.display = 'none';
  if (customerInfoSection) customerInfoSection.style.display = 'none';
  updateStepper(3);
  artistSection.style.display = 'block';
  await loadArtists();
});

customerInfoForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  showInlineError(customerInfoError, '');

  const name = (customerNameInput?.value || '').trim();
  const surname = (customerSurnameInput?.value || '').trim();

  if (!name || !surname) {
    showInlineError(customerInfoError, 'Lütfen ad ve soyad girin.');
    return;
  }

  const { ok, data } = await api('/api/register-customer', {
    method: 'POST',
    body: JSON.stringify({ phone: savedPhone, name, surname }),
  });

  if (!ok || !data.success) {
    showInlineError(customerInfoError, data.message || 'Kayıt yapılamadı');
    return;
  }

  updateStepper(3);
  if (welcomeName) welcomeName.textContent = `Hoş geldiniz, ${name} ${surname}`;
  if (welcomeOverlay) welcomeOverlay.style.display = 'flex';
});

document.getElementById('verify-cancel-btn')?.addEventListener('click', () => {
  if (countdownInterval) clearInterval(countdownInterval);
  verifyOverlay.style.display = 'none';
  verifyOtpApi.clearOtp();
  if (verifyError) verifyError.textContent = '';
});

resendBtn?.addEventListener('click', async () => {
  const { ok, data } = await api('/api/send-code', {
    method: 'POST',
    body: JSON.stringify({ phone: savedPhone }),
  });
  if (!ok || !data.success) {
    showVerifyError(data.message || 'Kod gönderilemedi');
    return;
  }
  verifyOtpApi.clearOtp();
  verifyOtpApi.focusFirst();
  startCountdown(120);
  showSuccess('Kod Gönderildi', 'Yeni doğrulama kodu WhatsApp üzerinden gönderildi.');
});

async function loadArtists() {
  artistCards.innerHTML = '<p class="loading-text">Yükleniyor...</p>';
  artistContinueBtn.disabled = true;
  savedArtistId = null;
  savedArtistPhone = '';
  savedArtistName = '';

  const { ok, data } = await api('/api/artists', { method: 'GET' });
  if (!ok || !Array.isArray(data)) {
    artistCards.innerHTML = '<p class="empty-message">Personel yüklenemedi</p>';
    return;
  }

  artistCards.innerHTML = '';
  data.forEach((artist) => {
    const card = document.createElement('div');
    card.className = 'artist-card';
    card.innerHTML = `
      <div class="artist-radio"></div>
      <div class="artist-photo">
        ${artist.profile_photo ? `<img src="${escapeHtml(artist.profile_photo)}" alt="${escapeHtml(artist.name)}">` : '<i class="fas fa-user"></i>'}
      </div>
      <div class="artist-info">
        <div class="artist-name">${escapeHtml(artist.name)}</div>
        <div class="artist-title"><i class="fas fa-pen-nib"></i> Dövme Sanatçısı</div>
      </div>
    `;
    card.addEventListener('click', () => {
      document.querySelectorAll('.artist-card').forEach((c) => c.classList.remove('selected'));
      card.classList.add('selected');
      savedArtistId = artist.id;
      savedArtistPhone = artist.phone || '';
      savedArtistName = artist.name || '';
      artistContinueBtn.disabled = false;
    });
    artistCards.appendChild(card);
  });
}

artistContinueBtn?.addEventListener('click', async () => {
  if (!savedArtistId) return;
  artistSection.style.display = 'none';
  if (tattooConfigSection) tattooConfigSection.style.display = 'block';
  updateStepper(4);
  await initTattooConfigStep();
});

tattooConfigBackBtn?.addEventListener('click', () => {
  if (tattooConfigSection) tattooConfigSection.style.display = 'none';
  artistSection.style.display = 'block';
  updateStepper(3);
});

tattooConfigContinueBtn?.addEventListener('click', () => {
  submitTattooRequest();
});

function getTattooWhatsAppContext(extra = {}) {
  const style = getStyleMeta(savedTattooStyle);
  const region = getRegionMeta(savedBodyRegion);
  return {
    artistPhone: savedArtistPhone,
    summary: {
      styleLabel: style?.label || extra.styleLabel || '',
      regionLabel: region?.label || extra.regionLabel || '',
      size: savedConfigSize || extra.size || '',
      undecided: !!extra.undecided,
      preConsultation: !!extra.preConsultation,
      artistName: savedArtistName,
    },
  };
}

async function submitTattooRequest({ preConsultation = false, undecided = false, triggerBtn = null } = {}) {
  if (!savedArtistId) {
    showInlineError(tattooConfigError, 'Lütfen önce bir dövmeci seçin.');
    return;
  }

  showInlineError(tattooConfigError, '');

  if (!undecided && !preConsultation) {
    if (!savedTattooStyle || !savedBodyRegion) {
      showInlineError(tattooConfigError, 'Lütfen silüetten bir bölge ve bir tarz seçin.');
      return;
    }
    if (!savedConfigSize) {
      showInlineError(tattooConfigError, 'Lütfen dövme büyüklüğünü seçin.');
      return;
    }
  }

  const buttons = [tattooConfigContinueBtn, tattooConfigUndecidedBtn, tattooConfigConsultationBtn, triggerBtn].filter(Boolean);
  buttons.forEach((b) => { b.disabled = true; });

  const regionMeta = getRegionMeta(savedBodyRegion);
  const loyaltyCodeRaw = document.getElementById('tattoo-loyalty-code')?.value?.trim() || '';

  const payload = {
    phone: savedPhone,
    staff_id: savedArtistId,
    config_undecided: undecided,
    reference_image: '',
    description: '',
  };

  if (loyaltyCodeRaw) {
    payload.loyalty_code = loyaltyCodeRaw.toUpperCase();
    try {
      const check = await api('/api/loyalty/validate-code', {
        method: 'POST',
        body: JSON.stringify({ phone: savedPhone, loyalty_code: payload.loyalty_code }),
      });
      if (!check.ok || !check.data.success) {
        showInlineError(tattooConfigError, check.data?.message || 'İndirim kodu geçersiz');
        buttons.forEach((b) => { b.disabled = false; });
        return;
      }
    } catch (_e) {
      showInlineError(tattooConfigError, 'İndirim kodu doğrulanamadı');
      buttons.forEach((b) => { b.disabled = false; });
      return;
    }
  }

  if (preConsultation) {
    Object.assign(payload, {
      pre_consultation: true,
      tattoo_style: 'pre_consultation',
      body_area: 'Ön görüşme',
    });
  } else if (undecided) {
    Object.assign(payload, {
      tattoo_style: 'undecided',
      body_area: 'Henüz belirlenmedi',
      size: null,
      body_region: '',
    });
  } else {
    Object.assign(payload, {
      size: savedConfigSize,
      body_region: savedBodyRegion,
      body_area: regionMeta?.label || '',
      tattoo_style: savedTattooStyle,
    });
  }

  const waCtx = getTattooWhatsAppContext({
    undecided,
    preConsultation,
    regionLabel: payload.body_area,
    styleLabel: preConsultation ? 'Ön görüşme' : undecided ? 'Henüz belirlenmedi' : undefined,
  });

  try {
    const { ok, data } = await api('/api/tattoo-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!ok || !data.success) {
      showInlineError(tattooConfigError, data.message || 'Talep gönderilemedi');
      return;
    }

    if (tattooConfigSection) tattooConfigSection.style.display = 'none';
    updateStepper(5);

    let defaultMessage = 'Talebiniz alındı. Dövmeci süre belirleyip link gönderecek.';
    if (data.loyalty_discount?.code) {
      defaultMessage += ` İndirim kodunuz (${data.loyalty_discount.code}) talebe eklendi.`;
    }
    if (preConsultation) {
      defaultMessage = 'Ön görüşme talebiniz alındı. Dövmeci sizinle iletişime geçecek.';
    } else if (undecided) {
      defaultMessage = 'Talebiniz alındı. Dövmeci sizinle iletişime geçecek.';
    }

    showTattooRequestSuccess(data, defaultMessage, () => location.reload(), waCtx);
  } finally {
    buttons.forEach((b) => { b.disabled = false; });
  }
}

tattooConfigUndecidedBtn?.addEventListener('click', () => {
  submitTattooRequest({ undecided: true, triggerBtn: tattooConfigUndecidedBtn });
});

tattooConfigConsultationBtn?.addEventListener('click', () => {
  submitTattooRequest({ preConsultation: true, triggerBtn: tattooConfigConsultationBtn });
});

function escapeHtml(text) {
  if (text === null || text === undefined) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// =============================================
// MÜŞTERİ GİRİŞİ (Sidebar)
// =============================================
(function initCustomerLogin() {
  const loginOverlay  = document.getElementById('customer-login-overlay');
  const verifyOverlay = document.getElementById('customer-verify-overlay');
  const loginForm     = document.getElementById('customer-login-form');
  const loginPhone    = document.getElementById('customer-login-phone');
  const loginError    = document.getElementById('customer-login-error');
  const verifyForm    = document.getElementById('customer-verify-form');
  const codeInput     = document.getElementById('customer-code');
  const customerOtpApi = setupOtpBoxes(
    document.getElementById('customer-verify-otp-boxes'),
    codeInput
  );
  const verifyError   = document.getElementById('customer-verify-error');
  const timerSpan     = document.getElementById('customer-timer');
  const countdownEl   = document.getElementById('customer-countdown-timer');
  const resendBtn     = document.getElementById('customer-resend-btn');

  let phone = '';
  let timerInterval = null;

  function openLogin() {
    loginOverlay.style.display = 'flex';
    closeSidebar();
    if (loginPhone) loginPhone.focus();
  }

  function closeLogin() {
    loginOverlay.style.display = 'none';
    if (loginForm) loginForm.reset();
    showErr(loginError, '');
  }

  function openVerify() {
    verifyOverlay.style.display = 'flex';
    loginOverlay.style.display = 'none';
    customerOtpApi.clearOtp();
    customerOtpApi.focusFirst();
    startTimer(120);
  }

  function closeVerify() {
    verifyOverlay.style.display = 'none';
    if (verifyForm) verifyForm.reset();
    customerOtpApi.clearOtp();
    showErr(verifyError, '');
    clearInterval(timerInterval);
  }

  function showErr(el, msg) {
    if (!el) return;
    el.textContent = msg;
    el.style.display = msg ? 'block' : 'none';
  }

  function startTimer(seconds) {
    clearInterval(timerInterval);
    let remaining = seconds;
    if (resendBtn) resendBtn.style.display = 'none';
    updateTimer(remaining);
    timerInterval = setInterval(() => {
      remaining--;
      updateTimer(remaining);
      if (remaining <= 0) {
        clearInterval(timerInterval);
        if (timerSpan) timerSpan.textContent = 'Süre doldu!';
        if (resendBtn) resendBtn.style.display = 'inline-block';
      }
    }, 1000);
  }

  function updateTimer(s) {
    if (!timerSpan) return;
    const m = Math.floor(s / 60);
    timerSpan.textContent = `${m}:${String(s % 60).padStart(2, '0')}`;
  }

  // Sidebar butonu
  document.getElementById('sidebar-customer-login')?.addEventListener('click', openLogin);

  // Kapat butonları
  document.getElementById('customer-login-cancel-btn')?.addEventListener('click', closeLogin);
  document.getElementById('customer-verify-cancel-btn')?.addEventListener('click', closeVerify);

  // Telefon formu gönder
  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const value = (loginPhone?.value || '').trim();
    if (!/^[0-9]{10}$/.test(value)) {
      showErr(loginError, 'Lütfen geçerli bir telefon numarası girin.');
      return;
    }
    showErr(loginError, '');
    const { ok, data } = await api('/api/send-code', {
      method: 'POST',
      body: JSON.stringify({ phone: value }),
    });
    if (!ok || !data.success) {
      showErr(loginError, data.message || 'Kod gönderilemedi');
      return;
    }
    phone = value;
    openVerify();
  });

  // Doğrulama formu gönder
  verifyForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = (codeInput?.value || '').trim();
    if (!code || code.length !== 6) {
      showErr(verifyError, 'Lütfen 6 haneli kodu girin.');
      return;
    }
    showErr(verifyError, '');
    const { ok, data } = await api('/api/customer/login', {
      method: 'POST',
      body: JSON.stringify({ phone, code }),
    });
    if (!ok || !data.success) {
      showErr(verifyError, data.message || 'Doğrulama başarısız');
      return;
    }
    clearInterval(timerInterval);
    // Token ve müşteri bilgisini kaydet
    localStorage.setItem('customerToken', data.token);
    localStorage.setItem('customerData', JSON.stringify(data.customer));
    // Müşteri paneline yönlendir
    window.location.href = 'customer-panel.html';
  });

  // Tekrar kod gönder
  resendBtn?.addEventListener('click', async () => {
    const { ok, data } = await api('/api/send-code', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    });
    if (!ok || !data.success) {
      showErr(verifyError, data.message || 'Kod gönderilemedi');
      return;
    }
    customerOtpApi.clearOtp();
    customerOtpApi.focusFirst();
    startTimer(120);
  });
})();

