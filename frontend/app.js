/* =====================================================================
   ORANGE TATTOO · Müşteri Paneli — vanilla JS
   Backend bağlantısı: aşağıdaki `api` nesnesi.
   Akış: telefon doğrula → sanatçı seç → dövme tarifi → talep gönder
   ===================================================================== */
'use strict';

// Backend: mevcut Flask API (/api/send-code, /api/verify-code, /api/register-customer)
// Yerelde statik sunucu (:8000) -> backend :3000, canlıda aynı origin.
const API_BASE_URL = (() => {
  const stored = localStorage.getItem('API_BASE_URL');
  if (stored) return stored.replace(/\/$/, '');
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  return local && location.port && location.port !== '3000' ? 'http://127.0.0.1:3000' : '';
})();
const call = async (method, path, body) => {
  const r = await fetch(API_BASE_URL + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = await r.json().catch(() => ({}));
  return { ok: r.ok && data.success !== false, status: r.status, data };
};
const post = (path, body) => call('POST', path, body);
const tenDigits = p => p.replace(/\D/g, '').slice(-10);
const api = {
  sendCode: phone => post('/api/send-code', { phone: tenDigits(phone) }),
  customerLogin: (phone, code) => post('/api/customer/login', { phone: tenDigits(phone), code }),
  verifyCode: (phone, code) => post('/api/verify-code', { phone: tenDigits(phone), code }),
  async saveName(phone, fullName) {
    const parts = fullName.trim().split(/\s+/);
    const reg = await post('/api/register-customer', { phone: tenDigits(phone), name: parts[0] || null, surname: parts.slice(1).join(' ') || null });
    if (reg.ok && reg.data && reg.data.customer) localStorage.setItem('customerData', JSON.stringify(reg.data.customer));
    return reg;
  }
};

/* ---------- yardımcılar ---------- */
const wait = ms => new Promise(r => setTimeout(r, ms));
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover:hover) and (pointer:fine)').matches;

const mouse = { x: innerWidth / 2, y: innerHeight / 2, vx: 0, vy: 0, px: innerWidth / 2, py: innerHeight / 2 };
addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });

/* ---------- metin bölme ---------- */
function split(el, startIndex = 0) {
  const text = el.textContent;
  el.textContent = '';
  const wrap = document.createElement('span');
  wrap.className = 'split-wrap';
  let i = startIndex;
  for (const ch of text) {
    const s = document.createElement('span');
    s.className = 'char';
    s.textContent = ch === ' ' ? ' ' : ch;
    s.style.setProperty('--i', i++);
    wrap.appendChild(s);
  }
  el.appendChild(wrap);
  return i;
}
let ci = 0;
$$('[data-split]').forEach(el => { ci = split(el, ci); });
$$('.view').forEach(v => { let k = 0; $$('[data-split-w]', v).forEach(el => { k = split(el, k); }); });

/* ---------- kayan portfolyo duvarı ---------- */
const drift = $('#drift');
const pics = Array.from({ length: 21 }, (_, i) => `assets/img/t${String(i + 2).padStart(2, '0')}.jpg`);
const COLS = innerWidth < 920 ? 4 : 6;
const cols = [];
for (let c = 0; c < COLS; c++) {
  const col = document.createElement('div');
  col.className = 'drift__col';
  const list = pics.slice(c * 3 % pics.length).concat(pics.slice(0, c * 3 % pics.length)).slice(0, 7);
  [...list, ...list].forEach(src => {
    const img = new Image();
    img.src = src; img.alt = ''; img.decoding = 'async';
    col.appendChild(img);
  });
  drift.appendChild(col);
  cols.push({ el: col, y: -Math.random() * 400, speed: (0.25 + (c % 3) * 0.12) * (c % 2 ? 1 : -1) });
}

/* ---------- imleç ---------- */
const cursor = $('#cursor'), cDot = $('.cursor__dot'), cRing = $('.cursor__ring'), cLabel = $('#cursorLabel');
const ring = { x: mouse.x, y: mouse.y };
if (finePointer) {
  document.addEventListener('pointerover', e => {
    const t = e.target.closest('[data-cursor],a,button,input,label,.otp input');
    cursor.classList.toggle('is-hover', !!t && !t.dataset.cursor);
    cursor.classList.toggle('is-label', !!t && !!t.dataset.cursor);
    cLabel.textContent = t && t.dataset.cursor ? t.dataset.cursor : '';
  });
  document.addEventListener('pointerleave', () => cursor.classList.add('is-hidden'));
  document.addEventListener('pointerenter', () => cursor.classList.remove('is-hidden'));
}

/* ---------- mıknatıs butonlar ---------- */
$$('.btn').forEach(btn => {
  btn.addEventListener('pointermove', e => {
    const r = btn.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    btn.style.setProperty('--bx', x + 'px');
    btn.style.setProperty('--by', y + 'px');
    if (!btn.disabled && finePointer) btn.style.transform = `translate(${(x / r.width - .5) * 8}px, ${(y / r.height - .5) * 6}px)`;
  });
  btn.addEventListener('pointerleave', () => { btn.style.transform = ''; });
  btn.addEventListener('click', e => { if (!btn.disabled) sparks(e.clientX, e.clientY); });
});

/* ---------- reel ---------- */
const reel = $('#reel');
const vids = $$('.reel__v', reel);
const bars = $$('.reel__bars i', reel);
const titles = ['Yakın plan', 'Portfolyo'];
let rIdx = 0;
function playReel(i) {
  rIdx = i;
  vids.forEach((v, k) => {
    v.classList.toggle('is-on', k === i);
    if (k === i) { v.currentTime = 0; v.play().catch(() => {}); } else v.pause();
  });
  bars.forEach((b, k) => { b.style.width = k < i ? '100%' : '0%'; });
  $('#reelIdx').textContent = `0${i + 1} / 0${vids.length}`;
  const t = $('#reelTitle');
  t.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.16,1,.3,1)' });
  t.textContent = titles[i];
}
vids.forEach((v, k) => v.addEventListener('ended', () => playReel((k + 1) % vids.length)));
reel.addEventListener('click', () => playReel((rIdx + 1) % vids.length));
reel.addEventListener('click', e => e.stopPropagation());

/* ---------- sanatçı kamerası ---------- */
const cam = $('#cam'), camVids = $$('.cam__v'), camClock = $('#camClock');
const camCaps = $$('.cam__artist'), camTabs = $$('.cam__tab'), camBars = $$('.cam__tab b');
$$('[data-split-n]').forEach(el => split(el, 0));
let aIdx = 0;
function showArtist(i) {
  aIdx = i;
  camVids.forEach((v, k) => {
    v.classList.toggle('is-on', k === i);
    if (k === i) { v.currentTime = 0; v.play().catch(() => {}); } else v.pause();
  });
  camCaps.forEach((c, k) => c.classList.toggle('is-on', k === i));
  camTabs.forEach((t, k) => { t.classList.toggle('is-on', k === i); t.setAttribute('aria-selected', k === i); });
  camBars.forEach((b, k) => { if (k !== i) b.style.width = '0%'; });
  $('#camLabel').textContent = `Stüdyo · Cam 0${i + 1}`;
}
camVids.forEach((v, k) => v.addEventListener('ended', () => showArtist((k + 1) % camVids.length)));
camTabs.forEach((t, k) => t.addEventListener('click', e => { e.stopPropagation(); cam.style.setProperty('--cd', '120ms'); showArtist(k); }));
cam.addEventListener('pointermove', e => {
  const r = cam.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  cam.style.setProperty('--ry', `${(x - .5) * 14}deg`);
  cam.style.setProperty('--rx', `${(.5 - y) * 10}deg`);
});
cam.addEventListener('pointerleave', () => { cam.style.removeProperty('--ry'); cam.style.removeProperty('--rx'); });
function tickClock() {
  const d = new Date();
  camClock.textContent = [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':');
}
tickClock(); setInterval(tickClock, 1000);

/* ---------- panel ışığı ---------- */
const panel = $('#panel'), pBorder = $('.panel__border');
panel.addEventListener('pointermove', e => {
  const r = panel.getBoundingClientRect();
  panel.style.setProperty('--px', (e.clientX - r.left) + 'px');
  panel.style.setProperty('--py', (e.clientY - r.top) + 'px');
});


/* ---------- parçacık efekti ---------- */
const fx = $('#fx'), ctx = fx.getContext('2d');
let dpr = Math.min(devicePixelRatio || 1, 2), parts = [];
function sizeFx() { fx.width = innerWidth * dpr; fx.height = innerHeight * dpr; }
sizeFx(); addEventListener('resize', sizeFx);
function sparks(x, y, n = 22) {
  if (reduced) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 6;
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.5, life: 1, r: 1 + Math.random() * 2.2, kind: 'spark', hue: Math.random() < .7 ? '255,106,26' : '255,220,190' });
  }
}
function inkBurst(x, y) {
  if (reduced) return;
  for (let i = 0; i < 46; i++) {
    const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 9;
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, r: 2 + Math.random() * 7, kind: 'ink', hue: ['255,106,26', '255,138,61', '95,211,141', '243,236,227'][i % 4] });
  }
}
const CONFETTI = ['255,106,26', '255,138,61', '95,211,141', '243,236,227', '255,220,120', '255,90,140'];
function firework(x, y, n = 64) {
  const hue = CONFETTI[Math.floor(Math.random() * CONFETTI.length)];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * .1, s = 3 + Math.random() * 6;
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, r: 1.5 + Math.random() * 2.2, kind: 'spark', hue });
  }
}
function confettiRain(n = 140) {
  for (let i = 0; i < n; i++) {
    parts.push({ x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * .5, vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 4,
      life: 1, r: 4 + Math.random() * 5, kind: 'confetti', rot: Math.random() * 6.28, vr: (Math.random() - .5) * .35, hue: CONFETTI[i % CONFETTI.length] });
  }
}
// Ekranın tamamını kaplayan kutlama: havai fişekler + konfeti yağmuru
function celebrate() {
  if (reduced) return;
  confettiRain(160);
  for (let i = 0; i < 9; i++) {
    setTimeout(() => {
      firework(innerWidth * (.12 + Math.random() * .76), innerHeight * (.15 + Math.random() * .45), 70);
      if (i % 3 === 0) confettiRain(50);
    }, i * 380);
  }
  setTimeout(() => inkBurst(innerWidth / 2, innerHeight / 2), 200);
}
function drawFx() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter(p => p.life > 0);
  for (const p of parts) {
    if (p.kind === 'confetti') {
      p.x += p.vx + Math.sin(p.rot) * 1.2; p.y += p.vy; p.rot += p.vr; p.vy = Math.min(p.vy + .02, 6);
      if (p.y > innerHeight + 20) p.life = 0;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = `rgba(${p.hue},1)`; ctx.fillRect(-p.r, -p.r * .5, p.r * 2, p.r);
      ctx.restore();
      continue;
    }
    p.x += p.vx; p.y += p.vy;
    p.vx *= p.kind === 'ink' ? .93 : .95; p.vy = p.vy * (p.kind === 'ink' ? .93 : .95) + (p.kind === 'spark' ? .18 : .05);
    p.life -= p.kind === 'ink' ? .012 : .022;
    ctx.beginPath();
    ctx.fillStyle = `rgba(${p.hue},${Math.max(p.life, 0)})`;
    ctx.arc(p.x, p.y, Math.max(0, p.r * (p.kind === 'ink' ? (1.4 - p.life * .4) : p.life)), 0, Math.PI * 2);
    ctx.fill();
  }
}

/* ---------- ana döngü ---------- */
let ang = 0, last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 16.67, 3); last = now;
  mouse.vx = lerp(mouse.vx, mouse.x - mouse.px, .1); mouse.vy = lerp(mouse.vy, mouse.y - mouse.py, .1);
  mouse.px = mouse.x; mouse.py = mouse.y;
  const boost = 1 + clamp(Math.hypot(mouse.vx, mouse.vy) * .06, 0, 3);

  if (!reduced) {
    const nx = (mouse.x / innerWidth - .5), ny = (mouse.y / innerHeight - .5);
    cols.forEach((c, i) => {
      const h = c.el.scrollHeight / 2;
      c.y += c.speed * dt * boost;
      if (c.y <= -h) c.y += h;
      if (c.y > 0) c.y -= h;
      c.el.style.transform = `translate3d(${nx * -30 * (1 + i % 3 * .4)}px, ${c.y + ny * -20}px, 0)`;
    });
    document.documentElement.style.setProperty('--sx', mouse.x + 'px');
    document.documentElement.style.setProperty('--sy', mouse.y + 'px');

    ang = (ang + .55 * dt) % 360;
    pBorder.style.setProperty('--ang', ang + 'deg');
  }

  if (finePointer) {
    ring.x = lerp(ring.x, mouse.x, .16); ring.y = lerp(ring.y, mouse.y, .16);
    cDot.style.transform = `translate3d(${mouse.x}px,${mouse.y}px,0)`;
    cRing.style.transform = `translate3d(${ring.x}px,${ring.y}px,0)`;
  }

  const cv = camVids[aIdx];
  if (cv && cv.duration) camBars[aIdx].style.width = (cv.currentTime / cv.duration * 100) + '%';

  const v = vids[rIdx];
  if (v && v.duration) bars[rIdx].style.width = (v.currentTime / v.duration * 100) + '%';

  drawFx();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/* ---------- ön yükleyici ---------- */
(async function boot() {
  const loader = $('#loader'), count = $('#loaderCount'), ringEl = $('.loader__ring circle');
  const assets = [...[...vids, ...camVids].map(v => new Promise(r => { if (v.readyState >= 3) r(); else { v.addEventListener('canplaythrough', r, { once: true }); v.addEventListener('error', r, { once: true }); } })),
    document.fonts ? document.fonts.ready : Promise.resolve()];
  let loaded = 0; assets.forEach(p => p.then(() => loaded++));
  const cap = Promise.race([Promise.all(assets), wait(4000)]);
  let shown = 0, done = false;
  cap.then(() => { done = true; });
  const minTime = reduced ? 0 : 1400, t0 = performance.now();
  await new Promise(res => {
    (function tick() {
      const target = done && performance.now() - t0 > minTime ? 100 : Math.min(92, (loaded / assets.length) * 70 + (performance.now() - t0) / minTime * 30);
      shown = lerp(shown, target, .12);
      if (target === 100 && shown > 99.4) shown = 100;
      const n = Math.round(shown);
      count.textContent = String(n).padStart(3, '0');
      ringEl.style.setProperty('--ring', 339.3 * (1 - n / 100));
      loader.style.setProperty('--p', n + '%');
      n >= 100 ? res() : requestAnimationFrame(tick);
    })();
  });
  await wait(250);
  loader.classList.add('is-done');
  document.body.classList.remove('is-loading');
  await wait(350);
  document.body.classList.add('is-in');
  playReel(0);
  showArtist(0);
  setTimeout(() => cam.style.setProperty('--cd', '150ms'), 3000);
  setTimeout(() => loader.remove(), 1400);
})();

/* =====================================================================
   FORM AKIŞI
   ===================================================================== */
const views = { 1: $('#vContact'), 2: $('#vOtp'), name: $('#vName'), 3: $('#vDone'), 4: $('#vArtist'), 5: $('#vConfig'), 6: $('#vSent') };
const TITLES = { 1: 'Hesabını doğrula', 2: 'Kodu onayla', name: 'Seni tanıyalım', 3: 'Doğrulama tamam', 4: 'Sanatçı seçimi', 5: 'Dövme detayları', 6: 'Talep alındı' };
let step = 1;
function goStep(key) {
  const n = key === 'name' ? 2 : key;   // ad görünümü 2. adımın parçası
  const from = views[step], to = views[key];
  from.classList.remove('is-active');
  from.classList.add('is-leaving');
  setTimeout(() => {
    from.classList.remove('is-leaving');
    to.classList.add('is-active');
  }, reduced ? 0 : 420);
  $$('.progress span').forEach((s, k) => { s.classList.toggle('is-on', k === n - 1); s.classList.toggle('is-done', k < n - 1); });
  const sn = $('#stepNow');
  sn.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(-8px)', opacity: 0 }], { duration: 200 }).onfinish = () => {
    sn.textContent = '0' + n;
    sn.animate([{ transform: 'translateY(8px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 350, easing: 'cubic-bezier(.16,1,.3,1)' });
  };
  $('.panel__title').textContent = (n === 1 && loginMode) ? 'Müşteri girişi' : TITLES[key];
  document.querySelector('.layout').classList.toggle('is-wide', n >= 4 && n <= 5);
  $('#panel').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
  step = key;
}

/* --- adım 1 --- */
const nameEl = $('#name'), nameErr = $('#nameErr'), nameBtn = $('#nameBtn'), phoneEl = $('#phone'), consentEl = $('#consent');
const phoneFld = $('#phoneFld'), phoneErr = $('#phoneErr'), sendBtn = $('#sendBtn');
const digits = v => v.replace(/\D/g, '');
const fmt = d => [d.slice(0, 3), d.slice(3, 6), d.slice(6, 8), d.slice(8, 10)].filter(Boolean).join(' ');
const phoneOk = () => { const d = digits(phoneEl.value); return d.length === 10 && d[0] === '5'; };
function showErr(el, msg) { el.textContent = msg; el.classList.toggle('is-on', !!msg); }
let loginMode = false;
function refresh() {
  phoneFld.classList.toggle('is-valid', phoneOk());
  sendBtn.disabled = loginMode ? !phoneOk() : !(phoneOk() && consentEl.checked);
}
function setMode(login) {
  loginMode = login;
  $('#consentRow').hidden = login;
  $('#contactLead').textContent = login
    ? 'Randevu aldığın telefon numarasını gir; doğrulama kodunu göndereceğiz.'
    : 'Tek kullanımlık kodu göndereceğiz. Randevu onayı ve hatırlatmalar bu numaraya gelir.';
  $('#modeHint').textContent = login ? 'Yeni talep mi oluşturacaksın?' : 'Daha önce randevu aldın mı?';
  $('#modeToggle').textContent = login ? 'Talep oluştur' : 'Giriş yap';
  $('#sendBtn .btn__label').textContent = login ? 'Giriş kodu gönder' : 'Doğrulama kodu gönder';
  if (step === 1) $('.panel__title').textContent = login ? 'Müşteri girişi' : TITLES[1];
  refresh();
}
$('#modeToggle').addEventListener('click', () => setMode(!loginMode));
$('#loginLink').addEventListener('click', () => {
  if (step !== 1) return;
  setMode(true);
  $('#panel').scrollIntoView({ behavior: 'smooth', block: 'center' });
  setTimeout(() => phoneEl.focus(), 400);
});
phoneEl.addEventListener('input', () => {
  let d = digits(phoneEl.value);
  if (d.startsWith('90') && d.length > 10) d = d.slice(2);
  if (d.startsWith('0')) d = d.slice(1);
  phoneEl.value = fmt(d.slice(0, 10));
  phoneFld.classList.remove('is-bad'); showErr(phoneErr, '');
  refresh();
});
phoneEl.addEventListener('blur', () => {
  const d = digits(phoneEl.value);
  if (d && !phoneOk()) showErr(phoneErr, d[0] !== '5' ? 'Cep numarası 5 ile başlamalı.' : 'Numara eksik görünüyor.');
});
nameEl.addEventListener('input', () => { nameBtn.disabled = nameEl.value.trim().length < 2; showErr(nameErr, ''); });
consentEl.addEventListener('change', refresh);
$('.switch__txt a').addEventListener('click', e => e.preventDefault());

let phoneE164 = '';
views[1].addEventListener('submit', async e => {
  e.preventDefault();
  if (!phoneOk()) { phoneFld.classList.add('is-bad'); showErr(phoneErr, 'Numarayı kontrol et.'); return; }
  phoneE164 = '+90' + digits(phoneEl.value);
  sendBtn.classList.add('is-loading'); sendBtn.disabled = true;
  const res = await api.sendCode(phoneE164).catch(() => ({ ok: false }));
  sendBtn.classList.remove('is-loading'); refresh();
  if (!res.ok) { showErr(phoneErr, 'Kod gönderilemedi, tekrar dene.'); return; }
  $('#sentTo').textContent = '+90 ' + phoneEl.value;
  clearOtp();
  goStep(2);
  startTimer();
  setTimeout(() => otp[0].focus(), 520);
});

/* --- adım 2 --- */
const otpWrap = $('#otp'), otp = $$('#otp input'), otpErr = $('#otpErr'), verifyBtn = $('#verifyBtn');
otp.forEach((el, k) => el.style.setProperty('--k', k));
const code = () => otp.map(i => i.value).join('');
function paint() {
  otp.forEach(i => i.classList.toggle('filled', !!i.value));
  verifyBtn.disabled = code().length !== 6 || busy;
  otpWrap.classList.remove('is-bad'); showErr(otpErr, '');
}
function clearOtp() { otp.forEach(i => { i.value = ''; i.classList.remove('filled'); }); otpWrap.classList.remove('is-bad', 'is-ok', 'is-checking'); verifyBtn.disabled = true; }
function fill(start, d) {
  d.slice(0, 6 - start).split('').forEach((c, k) => { otp[start + k].value = c; });
  paint();
  otp[Math.min(start + d.length, 5)].focus();
  if (code().length === 6) views[2].requestSubmit();
}
otp.forEach((el, i) => {
  el.addEventListener('input', () => {
    const d = digits(el.value);
    if (d.length > 1) return fill(i, d);
    el.value = d; paint();
    if (d && i < 5) otp[i + 1].focus();
    if (code().length === 6) views[2].requestSubmit();
  });
  el.addEventListener('keydown', e => {
    if (e.key === 'Backspace' && !el.value && i > 0) { e.preventDefault(); otp[i - 1].value = ''; otp[i - 1].focus(); paint(); }
    if (e.key === 'ArrowLeft' && i > 0) otp[i - 1].focus();
    if (e.key === 'ArrowRight' && i < 5) otp[i + 1].focus();
  });
  el.addEventListener('paste', e => { e.preventDefault(); fill(i, digits(e.clipboardData.getData('text'))); });
  el.addEventListener('focus', () => el.select());
});

let busy = false;
views[2].addEventListener('submit', async e => {
  e.preventDefault();
  if (busy || code().length !== 6) return;
  busy = true;
  verifyBtn.classList.add('is-loading'); verifyBtn.disabled = true;
  otpWrap.classList.add('is-checking');
  const res = await (loginMode ? api.customerLogin(phoneE164, code()) : api.verifyCode(phoneE164, code())).catch(() => ({ ok: false }));
  otpWrap.classList.remove('is-checking');
  verifyBtn.classList.remove('is-loading');
  busy = false;
  if (!res.ok) {
    otpWrap.classList.add('is-bad');
    showErr(otpErr, (loginMode && res.data && res.data.message) || 'Kod hatalı. Tekrar dene.');
    setTimeout(() => { otp.forEach(i => { i.value = ''; i.classList.remove('filled'); }); otp[0].focus(); verifyBtn.disabled = true; }, 450);
    return;
  }
  otpWrap.classList.add('is-ok');
  clearInterval(timerId);
  if (loginMode) {
    localStorage.setItem('customerToken', res.data.token);
    localStorage.setItem('customerData', JSON.stringify(res.data.customer));
    await wait(500);
    location.href = 'customer-panel.html';
    return;
  }
  await wait(500);
  const known = res.data && res.data.customer;
  if (known && (known.name || '').trim()) {
    // Daha önce kayıtlı: ad soyadı tekrar sorma
    localStorage.setItem('customerData', JSON.stringify({ ...known, phone: tenDigits(phoneE164) }));
    finishVerify(known.name);
  } else {
    goStep('name');
    setTimeout(() => nameEl.focus(), 520);
  }
});

views.name.addEventListener('submit', async e => {
  e.preventDefault();
  const full = nameEl.value.trim();
  if (full.length < 2) { showErr(nameErr, 'Adını yaz.'); return; }
  nameBtn.classList.add('is-loading'); nameBtn.disabled = true;
  const reg = await api.saveName(phoneE164, full).catch(() => ({ ok: false }));
  nameBtn.classList.remove('is-loading'); nameBtn.disabled = false;
  if (!reg.ok) { showErr(nameErr, 'Kaydedilemedi, tekrar dene.'); return; }
  finishVerify(full.split(/\s+/)[0]);
});

function finishVerify(fullName) {
  const first = (fullName || '').trim().split(/\s+/)[0] || 'dostum';
  const hello = $('#helloName');
  hello.dataset.splitW = ''; hello.textContent = first + '.';
  split(hello, $$('.char', $('#vDone .view__h')).length);
  $('#sumPhone').textContent = '+90 ' + phoneEl.value;
  goStep(3);
  setTimeout(() => {
    const b = $('#vDone .badge').getBoundingClientRect();
    inkBurst(b.left + b.width / 2, b.top + b.height / 2);
  }, 900);
}

$('#editPhone').addEventListener('click', () => {
  clearInterval(timerId);
  goStep(1);
  setTimeout(() => phoneEl.focus(), 520);
});

/* geri sayım */
let timerId;
const arc = $('#timerArc'), tTxt = $('#timerTxt'), resendBtn = $('#resendBtn');
function startTimer(sec = 60) {
  clearInterval(timerId);
  resendBtn.disabled = true;
  let t = sec;
  const tick = () => {
    tTxt.textContent = `0:${String(Math.max(t, 0)).padStart(2, '0')}`;
    arc.style.strokeDashoffset = 97.4 * (1 - t / sec);
    if (t <= 0) { clearInterval(timerId); resendBtn.disabled = false; tTxt.textContent = 'Süre doldu'; }
    t--;
  };
  tick();
  timerId = setInterval(tick, 1000);
}
resendBtn.addEventListener('click', async () => {
  resendBtn.disabled = true;
  tTxt.textContent = 'Gönderiliyor…';
  await api.sendCode(phoneE164);
  clearOtp(); otp[0].focus();
  startTimer();
});

/* --- adım 3 → 4 --- */
$('#toBooking').addEventListener('click', async () => {
  goStep(4);
  await loadArtists();
});

/* =====================================================================
   RANDEVU TALEBİ: sanatçı → tarz/bölge/boyut → gönder
   ===================================================================== */
const esc = t => { const d = document.createElement('div'); d.textContent = t ?? ''; return d.innerHTML; };
const ask = { artist: null, style: '', region: '', size: '' };

const TATTOO_SIZES = ['Minimal (2–5 cm)', 'Küçük - Orta (5–10 cm)', 'Orta (10–20 cm)', 'Büyük (20 cm ve üzeri)', 'Tam Bölge (Sleeve/Back)'];
const STYLES_FALLBACK = [
  ['old_school', 'Old School / Traditional'], ['neo_traditional', 'Neo-Traditional'], ['realism', 'Realism'],
  ['fine_line', 'Fine Line / Minimalist'], ['geometric', 'Geometric'], ['watercolor', 'Watercolor'],
  ['irezumi', 'Irezumi'], ['blackwork', 'Blackwork'], ['tribal', 'Tribal'], ['trash_polka', 'Trash Polka']
].map(([id, label]) => ({ id, label }));
const REGIONS_FALLBACK = [
  ['head', 'Baş / ense', 8], ['neck', 'Boyun', 7], ['chest', 'Göğüs', 6], ['ribs', 'Kaburga', 9], ['stomach', 'Karın', 7],
  ['back_upper', 'Üst sırt', 5], ['back_lower', 'Alt sırt / bel', 6], ['shoulder', 'Omuz', 5], ['upper_arm', 'Üst kol', 4],
  ['forearm', 'Ön kol', 3], ['wrist', 'Bilek', 4], ['hand', 'El / parmak', 7], ['thigh', 'Uyluk', 5], ['knee', 'Diz', 8],
  ['calf', 'Baldır', 4], ['ankle', 'Ayak bileği', 5], ['foot', 'Ayak üstü', 6]
].map(([id, label, pain]) => ({ id, label, pain }));

/* silüet: komşu bölgeler köşe paylaşır, sol taraf çizilir, sağ taraf aynalanır */
const mirror = pts => pts.map(([x, y]) => [200 - x, y]);
const poly = pts => 'M' + pts.map(([x, y]) => `${x},${y}`).join(' L') + ' Z';
const pair = pts => poly(pts) + ' ' + poly(mirror(pts));
const ZONE_PATHS = {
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
  foot: pair([[74, 366], [92, 366], [94, 388], [64, 388]])
};
const VIEW_ONLY = { chest: 'front', ribs: 'front', stomach: 'front', back_upper: 'back', back_lower: 'back' };
const tier = p => (p <= 3 ? 'lo' : p <= 6 ? 'mid' : 'hi');
const painTxt = p => (p <= 3 ? 'Az acı' : p <= 6 ? 'Orta acı' : 'Yüksek acı');

/* --- sanatçı --- */
const artistList = $('#artistList'), artistNext = $('#artistNext'), artistErr = $('#artistErr');
const initials = n => (n || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
async function loadArtists() {
  ask.artist = null; artistNext.disabled = true; showErr(artistErr, '');
  artistList.innerHTML = '<p class="empty">Yükleniyor…</p>';
  const res = await call('GET', '/api/artists').catch(() => ({ ok: false }));
  const list = res.data;
  if (!res.ok || !Array.isArray(list) || !list.length) {
    artistList.innerHTML = '<p class="empty">Sanatçılar yüklenemedi. Sayfayı yenileyip tekrar dene.</p>';
    return;
  }
  artistList.innerHTML = '';
  list.forEach(a => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'artist'; b.dataset.cursor = 'Seç';
    b.innerHTML = `<span class="artist__ph">${a.profile_photo ? `<img src="${esc(a.profile_photo)}" alt="">` : esc(initials(a.name))}</span>
      <span class="artist__t"><b>${esc(a.name)}</b><span class="mono">Dövme sanatçısı</span></span><i class="artist__r"></i>`;
    b.addEventListener('click', () => {
      $$('.artist', artistList).forEach(x => x.classList.remove('is-on'));
      b.classList.add('is-on');
      ask.artist = { id: a.id, name: a.name || '', phone: a.phone || '' };
      artistNext.disabled = false;
    });
    artistList.appendChild(b);
  });
}
artistNext.addEventListener('click', async () => {
  if (!ask.artist) return;
  goStep(5);
  await initConfig();
});
$('#configBack').addEventListener('click', () => { goStep(4); });

/* --- tarz / bölge / boyut --- */
let meta = null;
const styleChips = $('#styleChips'), regionChips = $('#regionChips'), sizeChips = $('#sizeChips'), sizeBox = $('#sizeBox');
const bodySvg = $('#bodySvg'), bodyZones = $('#bodyZones'), regionLabel = $('#regionLabel');
const configSend = $('#configSend'), configErr = $('#configErr');
const regionMeta = id => (meta?.regions || []).find(r => r.id === id) || null;
const styleMeta = id => (meta?.styles || []).find(s => s.id === id) || null;

async function loadMeta() {
  if (meta) return meta;
  const res = await call('GET', '/api/tattoo-config').catch(() => ({ ok: false }));
  meta = res.ok && res.data.styles && res.data.regions ? res.data : { styles: STYLES_FALLBACK, regions: REGIONS_FALLBACK };
  return meta;
}
function chip(label, cls = '') {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'chip ' + cls; b.textContent = label;
  return b;
}
function setBodyView(v) {
  bodySvg.dataset.view = v;
  $$('.body__toggle button').forEach(b => { const on = b.dataset.view === v; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
}
$$('.body__toggle button').forEach(b => b.addEventListener('click', () => setBodyView(b.dataset.view)));

function syncConfig() {
  $$('.chip', styleChips).forEach(c => c.classList.toggle('is-on', c.dataset.id === ask.style));
  $$('.chip', regionChips).forEach(c => c.classList.toggle('is-on', c.dataset.id === ask.region));
  $$('.chip', sizeChips).forEach(c => c.classList.toggle('is-on', c.dataset.id === ask.size));
  $$('.zone', bodyZones).forEach(z => z.classList.toggle('is-sel', z.dataset.id === ask.region));
  const r = regionMeta(ask.region);
  regionLabel.classList.toggle('is-empty', !r);
  regionLabel.textContent = r ? `${r.label} · ${painTxt(r.pain)} (${r.pain}/10)` : 'Bölge seçilmedi';
  sizeBox.hidden = !ask.region;
  configSend.disabled = !(ask.style && ask.region && ask.size);
  showErr(configErr, '');
}
function pickRegion(id) {
  ask.region = id;
  if (VIEW_ONLY[id]) setBodyView(VIEW_ONLY[id]);
  syncConfig();
}
async function initConfig() {
  await loadMeta();
  Object.assign(ask, { style: '', region: '', size: '' });
  $('#loyalty').value = '';
  styleChips.innerHTML = regionChips.innerHTML = sizeChips.innerHTML = bodyZones.innerHTML = '';
  meta.styles.forEach(s => { const c = chip(s.label); c.dataset.id = s.id; c.addEventListener('click', () => { ask.style = s.id; syncConfig(); }); styleChips.appendChild(c); });
  meta.regions.forEach(r => {
    const c = chip(r.label, 'chip--' + tier(r.pain)); c.dataset.id = r.id; c.addEventListener('click', () => pickRegion(r.id)); regionChips.appendChild(c);
    if (!ZONE_PATHS[r.id]) return;
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', ZONE_PATHS[r.id]);
    path.setAttribute('class', 'zone zone--' + tier(r.pain));
    path.dataset.id = r.id; path.dataset.view = VIEW_ONLY[r.id] || 'both';
    path.addEventListener('click', () => pickRegion(r.id));
    bodyZones.appendChild(path);
  });
  TATTOO_SIZES.forEach(v => { const c = chip(v); c.dataset.id = v; c.addEventListener('click', () => { ask.size = v; syncConfig(); }); sizeChips.appendChild(c); });
  setBodyView('front');
  syncConfig();
}

/* --- talep gönder --- */
const setBusy = on => [configSend, $('#undecidedBtn'), $('#consultBtn')].forEach(b => { b.disabled = on || (b === configSend && !(ask.style && ask.region && ask.size)); });
let lastSummary = {};
async function submitRequest({ undecided = false, consult = false } = {}) {
  if (!ask.artist) { showErr(configErr, 'Önce bir sanatçı seç.'); return; }
  const payload = { phone: tenDigits(phoneE164), staff_id: ask.artist.id, config_undecided: undecided, reference_image: '', description: '' };
  const code = $('#loyalty').value.trim().toUpperCase();
  setBusy(true);
  configSend.classList.add('is-loading');
  try {
    if (code) {
      const chk = await post('/api/loyalty/validate-code', { phone: payload.phone, loyalty_code: code }).catch(() => ({ ok: false, data: {} }));
      if (!chk.ok) { showErr(configErr, chk.data?.message || 'İndirim kodu doğrulanamadı.'); return; }
      payload.loyalty_code = code;
    }
    if (consult) Object.assign(payload, { pre_consultation: true, tattoo_style: 'pre_consultation', body_area: 'Ön görüşme' });
    else if (undecided) Object.assign(payload, { tattoo_style: 'undecided', body_area: 'Henüz belirlenmedi', size: null, body_region: '' });
    else Object.assign(payload, { size: ask.size, body_region: ask.region, body_area: regionMeta(ask.region)?.label || '', tattoo_style: ask.style });

    const res = await post('/api/tattoo-requests', payload).catch(() => ({ ok: false, data: {} }));
    if (!res.ok) { showErr(configErr, res.data?.message || 'Talep gönderilemedi, tekrar dene.'); return; }
    lastSummary = {
      consult, undecided,
      artistName: ask.artist.name,
      style: consult ? 'Ön görüşme' : undecided ? 'Henüz belirlenmedi' : styleMeta(ask.style)?.label || '',
      region: consult ? 'Ön görüşme' : undecided ? 'Henüz belirlenmedi' : regionMeta(ask.region)?.label || '',
      size: (consult || undecided) ? '' : ask.size
    };
    showSent(res.data);
  } finally {
    configSend.classList.remove('is-loading');
    setBusy(false);
  }
}
configSend.addEventListener('click', () => submitRequest());
$('#undecidedBtn').addEventListener('click', () => submitRequest({ undecided: true }));
$('#consultBtn').addEventListener('click', () => submitRequest({ consult: true }));

/* --- sonuç --- */
const waIntl = ph => {
  const d = String(ph || '').replace(/\D/g, '');
  if (d.startsWith('90') && d.length === 12) return d;
  if (d.startsWith('0') && d.length === 11) return '90' + d.slice(1);
  if (d.length === 10) return '90' + d;
  return d.length >= 11 ? d : null;
};
function waMessage(ref, sm) {
  const head = sm.consult ? 'Ön görüşme talep ettim.'
    : sm.undecided ? 'Dövme talebi oluşturdum; tarz, bölge ve boyutu henüz belirlemedim.'
    : 'Dövme talebi oluşturdum.';
  const lines = ['Merhaba,', '', head, ''];
  if (ref) lines.push(`Referans No: ${ref}`);
  if (sm.artistName) lines.push(`Sanatçı: ${sm.artistName}`);
  if (!sm.consult && !sm.undecided) {
    if (sm.style) lines.push(`Tarz: ${sm.style}`);
    if (sm.region) lines.push(`Bölge: ${sm.region}`);
    if (sm.size) lines.push(`Boyut: ${sm.size}`);
  }
  lines.push('', sm.consult ? 'Randevu planlamak ve süreç hakkında bilgi almak istiyorum.'
    : sm.undecided ? 'Birlikte seçenekleri konuşmak istiyorum.' : 'Referans görselimi paylaşabilirim.');
  return lines.join('\n');
}
function showSent(data) {
  const ref = data.reference_number || '';
  $('#refCode').textContent = ref || '—';
  $('#sentMsg').textContent = lastSummary.consult ? 'Ön görüşme talebin alındı. Sanatçı seninle iletişime geçecek.'
    : lastSummary.undecided ? 'Talebin alındı. Sanatçı seninle iletişime geçip birlikte planlama yapacak.'
    : 'Sanatçı inceleyip süre ve fiyat belirledikten sonra sana randevu linki gönderecek.'
      + (data.loyalty_discount?.code ? ` İndirim kodun (${data.loyalty_discount.code}) talebe eklendi.` : '');
  const intl = waIntl(ask.artist.phone);
  const waBox = $('#waBox');
  waBox.hidden = !intl;
  if (intl) {
    $('#waBtn').href = `https://wa.me/${intl}?text=${encodeURIComponent(waMessage(ref, lastSummary))}`;
    $('#waHint').textContent = lastSummary.consult || lastSummary.undecided
      ? 'Mesaj kutusu hazır dolar; önce onu gönder, sonra sorularını veya fikirlerini yaz.'
      : 'Referans görselin varsa sanatçıya WhatsApp\'tan iletebilirsin. Mesaj kutusu hazır dolar.';
  }
  goStep(6);
  setTimeout(celebrate, 700);
}
$('#refCopy').addEventListener('click', async e => {
  const t = e.currentTarget, ref = $('#refCode').textContent;
  try { await navigator.clipboard.writeText(ref); t.textContent = 'Kopyalandı'; } catch { t.textContent = 'Kopyalanamadı'; }
  setTimeout(() => { t.textContent = 'Kopyala'; }, 2000);
});
$('#newReq').addEventListener('click', async () => { goStep(4); await loadArtists(); });
