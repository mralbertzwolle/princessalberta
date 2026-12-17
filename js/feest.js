// Regie: koppelt scroll, cursor, muziek, karaoke, kat en toneel aan elkaar.
import * as muziek from './muziek.js';
import { bijHervatten, porren, tikKat } from './kat.js';
import { bedrijf, maakToneel, wijzer } from './toneel.js';

const { maat, rustig, liederen } = muziek;
const $ = (s, o = document) => o.querySelector(s);
const $$ = (s, o = document) => [...o.querySelectorAll(s)];
const wortel = document.documentElement;
const klem = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const zacht = (x, a, b) => {
  const t = klem((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const klok = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

wortel.classList.toggle('rustig', rustig);

// ---------- doek open ----------
let geopend = false;
let toneel = null;
function doekOpen() {
  if (geopend) return;
  geopend = true;
  wortel.classList.add('open');
  toneel?.open();
  setTimeout(() => toneel?.knal(0, 0.1, 110, 8), 700);
  setTimeout(() => $('.doek')?.remove(), 2200);
}

// ---------- granaat ----------
const pinKnop = $('#pin');
const slopActie = $('#slop');
let lontSinds = 0;
function trekPin() {
  if (toneel?.granaat.fase !== 'scherp') return;
  toneel.granaat.lont();
  lontSinds = performance.now();
  porren(0.2);
  // Muziek start nu, zodat de klap precies op het refrein valt.
  muziek.speel('slop', 59.1);
}
function naBoem() {
  slopActie.classList.add('ontploft');
  wortel.classList.add('dreun');
  setTimeout(() => wortel.classList.remove('dreun'), 600);
}

try {
  toneel = maakToneel($('#toneel'), {
    klaar: () => document.fonts.ready.then(doekOpen),
    boem: naBoem,
    pin: (zichtbaar, plek) => {
      pinKnop.hidden = !zichtbaar;
      if (zichtbaar) pinKnop.style.transform = `translate(${((plek.x + 1) / 2) * window.innerWidth}px, ${((1 - plek.y) / 2) * window.innerHeight}px) translate(-50%, -50%)`;
    },
  });
} catch (fout) {
  console.warn('Geen WebGL, we feesten plat verder.', fout);
  wortel.classList.add('plat');
}
setTimeout(doekOpen, toneel ? 3500 : 300);

let pak = null;
pinKnop.addEventListener('pointerdown', (e) => {
  pak = { x: e.clientX, y: e.clientY, ver: 0 };
  pinKnop.setPointerCapture(e.pointerId);
  toneel.granaat.pak();
});
pinKnop.addEventListener('pointermove', (e) => {
  if (!pak) return;
  pak.ver = toneel.granaat.trek(e.clientX - pak.x, e.clientY - pak.y);
  pinKnop.classList.toggle('bijna', pak.ver > 0.6);
});
// Loslaten is een echte gebruikershandeling, dus dan mag het geluid aan.
pinKnop.addEventListener('pointerup', () => {
  if (!pak) return;
  const raak = pak.ver > 0.6;
  toneel.granaat.los();
  pak = null;
  pinKnop.classList.remove('bijna');
  if (raak) trekPin();
});
pinKnop.addEventListener('pointercancel', () => {
  toneel.granaat.los();
  pak = null;
});
pinKnop.addEventListener('click', (e) => { if (e.detail === 0) trekPin(); });
$$('[data-trek]').forEach((k) => k.addEventListener('click', () => {
  if (toneel) trekPin();
  else {
    muziek.speel('slop', 59.1);
    naBoem();
  }
}));
$('[data-opnieuw]').addEventListener('click', () => {
  muziek.pauzeer();
  toneel?.granaat.opnieuw();
  slopActie.classList.remove('ontploft');
});

// ---------- cursor ----------
let vorigX = 0;
let vorigY = 0;
const bezet = 'a, button, input, textarea, label, video, summary, dialog, form';
window.addEventListener('pointermove', (e) => {
  wijzer.x = (e.clientX / window.innerWidth) * 2 - 1;
  wijzer.y = 1 - (e.clientY / window.innerHeight) * 2;
  const ver = Math.hypot(e.clientX - vorigX, e.clientY - vorigY);
  vorigX = e.clientX;
  vorigY = e.clientY;
  if (ver > 300) return;
  wijzer.snelheid = Math.min(1, wijzer.snelheid + ver / 900);
  wijzer.laatst = performance.now();
  porren(ver * 0.000012);
  if (toneel?.raak(0.8)) porren(0.008);
}, { passive: true });

window.addEventListener('pointerdown', (e) => {
  if (maat.stil || e.target.closest(bezet)) return;
  wijzer.x = (e.clientX / window.innerWidth) * 2 - 1;
  wijzer.y = 1 - (e.clientY / window.innerHeight) * 2;
  wijzer.laatst = performance.now();
  toneel?.raak(2.4);
  toneel?.knal(wijzer.x, wijzer.y, 26, 5);
  porren(0.03);
  if (e.target.closest('#contact')) kus(e.pageX, e.pageY);
});

const kussen = [];
function kus(x, y) {
  const k = $('#kus').content.firstElementChild.cloneNode(true);
  k.style.left = `${x}px`;
  k.style.top = `${y}px`;
  k.style.setProperty('--draai', `${Math.random() * 60 - 30}deg`);
  $('main').append(k);
  kussen.push(k);
  if (kussen.length > 14) kussen.shift().remove();
}

// ---------- letters die op de tel deinen en voor je cursor uitdijen ----------
const golven = $$('[data-golf]').map((kop) => {
  const naam = kop.textContent.trim().replace(/\s+/g, ' ');
  const regels = $$('span', kop).length ? $$('span', kop).map((s) => s.textContent.trim()) : [naam];
  kop.setAttribute('aria-label', naam);
  kop.textContent = '';
  const tekens = [];
  for (const regel of regels) {
    const r = document.createElement('span');
    r.className = 'golfregel';
    r.setAttribute('aria-hidden', 'true');
    for (const w of regel.split(' ')) {
      const wo = document.createElement('span');
      wo.className = 'golfwoord';
      for (const t of w) {
        const l = document.createElement('i');
        l.textContent = t;
        wo.append(l);
        tekens.push({ l, dik: 900, x: 0, y: 0 });
      }
      r.append(wo, ' ');
    }
    kop.append(r);
  }
  return { kop, tekens, zicht: false };
});
function meetGolven() {
  for (const g of golven) {
    for (const t of g.tekens) {
      t.l.style.width = '';
      t.l.style.fontVariationSettings = '';
      t.l.style.transform = '';
    }
    const k = g.kop.getBoundingClientRect();
    const maten = g.tekens.map((t) => t.l.getBoundingClientRect());
    g.tekens.forEach((t, i) => {
      t.x = maten[i].left + maten[i].width / 2 - k.left;
      t.y = maten[i].top + maten[i].height / 2 - k.top;
      t.l.style.width = `${maten[i].width}px`;
    });
  }
}
const ziet = new IntersectionObserver((lijst) => lijst.forEach((i) => {
  const g = golven.find((q) => q.kop === i.target);
  g.zicht = i.isIntersecting;
}));
golven.forEach((g) => ziet.observe(g.kop));
document.fonts.ready.then(meetGolven);

function golf(nu) {
  if (rustig) return;
  const mx = ((wijzer.x + 1) / 2) * window.innerWidth;
  const my = ((1 - wijzer.y) / 2) * window.innerHeight;
  for (const g of golven) {
    if (!g.zicht) continue;
    const k = g.kop.getBoundingClientRect();
    g.tekens.forEach((t, i) => {
      const af = Math.hypot(k.left + t.x - mx, k.top + t.y - my);
      const dicht = Math.exp(-(af * af) / 26000);
      const wil = 900 - dicht * 780;
      t.dik += (wil - t.dik) * 0.18;
      const hop = (i + maat.tel) % 2 === 0 ? maat.klap * 0.13 : 0;
      const y = -hop - dicht * 0.16 + Math.sin(nu / 520 + i * 0.5) * 0.018;
      t.l.style.transform = `translateY(${y.toFixed(3)}em) rotate(${((i % 2 ? 1 : -1) * (hop * 26 + dicht * 7)).toFixed(2)}deg)`;
      t.l.style.fontVariationSettings = `"wght" ${t.dik.toFixed(0)}, "SOFT" 100, "WONK" 0`;
    });
  }
}

// ---------- scroll ----------
const trommel = $('.trommel');
const kaarten = $$('.kaart', trommel);
const stap = 360 / kaarten.length;
const acten = ['top', 'poes', 'slop', 'kijk', 'contact'].map((id) => document.getElementById(id));
let vorigScroll = window.scrollY;
let rolDoel = 0;
let rolNu = 0;
let trommelSleep = 0;
function leesScroll() {
  const vh = window.innerHeight;
  const y = window.scrollY;
  porren(Math.abs(y - vorigScroll) * 0.000016);
  wijzer.snelheid = Math.min(1, wijzer.snelheid + Math.abs(y - vorigScroll) / 2500);
  vorigScroll = y;
  const vakken = acten.map((a) => a.getBoundingClientRect());
  const binnen = vakken.map((r) => klem((vh - r.top) / vh));
  const op = (i) => Math.min(zacht(binnen[i], i === 1 ? 0.12 : 0.3, 0.98), zacht(vakken[i].bottom / vh, 0.15, 0.85));
  bedrijf.hero = klem(-vakken[0].top / (vakken[0].height - vh));
  bedrijf.poes = op(1);
  bedrijf.slop = op(2);
  bedrijf.kijk = op(3);
  bedrijf.contact = op(4);
  bedrijf.kleur = binnen.slice(1).reduce((n, b) => n + zacht(b, 0.05, 0.95), 0);
  // Per kaart even blijven staan, daartussen doorzwiepen.
  const rol = klem(-vakken[3].top / (vakken[3].height - vh)) * (kaarten.length - 1);
  rolDoel = (Math.floor(rol) + zacht(rol % 1, 0.3, 0.7)) * stap;
  $('.zijzin').style.opacity = 1 - zacht(bedrijf.hero, 0.05, 0.3);
  wortel.classList.toggle('in-show', bedrijf.poes > 0.6 || bedrijf.slop > 0.6);
}

// ---------- draaitrommel ----------
kaarten.forEach((k, i) => {
  k.style.setProperty('--hoek', `${i * stap}deg`);
  k.addEventListener('focusin', () => { trommelSleep = -(i * stap) + rolDoel; });
});
let sleep = null;
const bak = $('.trommelbak');
bak.addEventListener('pointerdown', (e) => {
  if (e.target.closest('a, button, video')) return;
  sleep = { x: e.clientX, begin: trommelSleep };
});
window.addEventListener('pointermove', (e) => { if (sleep) trommelSleep = sleep.begin + (e.clientX - sleep.x) * 0.35; });
window.addEventListener('pointerup', () => {
  if (!sleep) return;
  sleep = null;
  trommelSleep = Math.round((trommelSleep - rolDoel) / stap) * stap + rolDoel;
});
$$('[data-rol]').forEach((k) => k.addEventListener('click', () => { trommelSleep -= Number(k.dataset.rol) * stap; }));
function draaiTrommel() {
  if (bedrijf.kijk < 0.01) return;
  const wil = -rolDoel + trommelSleep;
  rolNu += (wil - rolNu) * (rustig ? 1 : 0.09);
  trommel.style.setProperty('--draai', `${(rolNu + maat.klap * 1.2).toFixed(2)}deg`);
  kaarten.forEach((k, i) => {
    const hoek = ((((rolNu + i * stap + 180) % 360) + 360) % 360) - 180;
    const voor = Math.abs(hoek) < stap / 2;
    if (voor !== k.classList.contains('voor')) {
      k.classList.toggle('voor', voor);
      if (!voor) $('video', k)?.pause();
    }
  });
}

// ---------- karaoke ----------
const zing = $('#zing');
const nadruk = /^(poes|kater|slop|grenade|nul-nul|kusje|kus|nee|iedereen|niemand|ikke|potverdorie)\b/i;
muziek.op('regel', (lied, regel) => {
  jukeRegel.textContent = regel ? regel.woorden.join(' ') : 'Princess Alberta';
  if (!regel) {
    zing.textContent = '';
    return;
  }
  const p = document.createElement('p');
  p.style.setProperty('--n', Math.max(16, regel.woorden.join(' ').length));
  p.style.setProperty('--scheef', `${(Math.random() * 5 - 2.5).toFixed(1)}deg`);
  regel.woorden.forEach((w, i) => {
    const s = document.createElement('span');
    s.textContent = w;
    s.style.setProperty('--r', `${(Math.random() * 26 - 13).toFixed(0)}deg`);
    if (nadruk.test(w)) s.className = i % 2 ? 'hard geel' : 'hard blauw';
    p.append(s, ' ');
  });
  zing.replaceChildren(p);
});
muziek.op('woord', (lied, regel, i) => {
  zing.firstElementChild?.children[i]?.classList.add('raak');
  if (/^(poes|grenade|kater)/i.test(regel.woorden[i]) && bedrijf.poes + bedrijf.slop > 0.6) toneel?.knal(0, -0.1, 22, 6);
});

// ---------- jukebox ----------
const juke = $('.jukebox');
const jukeTitel = $('[data-titel]', juke);
const jukeRegel = $('[data-regel]', juke);
const jukeKnop = $('[data-speelknop]', juke);
const jukeSpoel = $('input', juke);
const jukeTijd = $('[data-tijd]', juke);
const jukeSpotify = $('[data-spotify]', juke);
let gekozen = 'poes';
jukeKnop.addEventListener('click', () => (maat.speelt ? muziek.pauzeer() : muziek.speel(gekozen)));
jukeSpoel.addEventListener('input', () => {
  const a = liederen[gekozen].audio;
  if (a.duration) a.currentTime = (jukeSpoel.value / 1000) * a.duration;
});
$$('[data-kies]').forEach((k) => k.addEventListener('click', () => muziek.speel(k.dataset.kies)));
$$('[data-speel]').forEach((k) => k.addEventListener('click', () => {
  const id = k.dataset.speel;
  if (maat.speelt && muziek.actief.id === id) muziek.pauzeer();
  else {
    muziek.speel(id, k.dataset.vanaf ? Number(k.dataset.vanaf) : undefined);
    toneel?.knal(0, -0.3, 70, 8);
  }
  if (k.dataset.ga) document.getElementById(k.dataset.ga).scrollIntoView({ behavior: rustig ? 'auto' : 'smooth' });
}));
muziek.op('stand', (lied, speelt) => {
  gekozen = lied?.id || gekozen;
  const l = liederen[gekozen];
  wortel.classList.toggle('speelt', speelt || maat.stil);
  wortel.dataset.lied = gekozen;
  jukeTitel.textContent = l.titel;
  jukeSpotify.href = l.spotify;
  jukeKnop.setAttribute('aria-label', speelt ? `Pauzeer ${l.titel}` : `Speel ${l.titel}`);
  $$('[data-kies]').forEach((k) => k.setAttribute('aria-pressed', String(k.dataset.kies === gekozen)));
});
$$('[data-tekst]').forEach((k) => k.addEventListener('click', () => document.getElementById(`blad-${k.dataset.tekst}`).showModal()));
$$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-dicht]')) d.close(); }));
$$('video[controls]').forEach((v) => v.addEventListener('play', () => muziek.pauzeer()));

// ---------- feestgroet doorsturen ----------
const deel = $('[data-deel]');
if (navigator.canShare?.({ files: [new File([''], 'a.jpg', { type: 'image/jpeg' })] })) {
  deel.textContent = 'Stuur door';
  deel.addEventListener('click', async (e) => {
    e.preventDefault();
    try {
      const beeld = await (await fetch(deel.href)).blob();
      await navigator.share({ files: [new File([beeld], deel.download, { type: 'image/jpeg' })], title: 'Feestgroet van Princess Alberta' });
    } catch (fout) {
      if (fout.name !== 'AbortError') window.location.assign(deel.href);
    }
  });
}

// ---------- op de tel en elk beeldje ----------
muziek.op('tel', (tel, een) => {
  toneel?.opTel(tel, een);
  if (maat.speelt) porren(0.0075);
});
bijHervatten(() => {
  toneel?.knal(0, -0.2, 160, 10);
  wortel.classList.add('dreun');
  setTimeout(() => wortel.classList.remove('dreun'), 600);
});

const deiners = $$('[data-dein]');
let vorig = performance.now();
function beeld(nu) {
  const dt = Math.min(0.1, (nu - vorig) / 1000);
  vorig = nu;
  muziek.tik(nu);
  wijzer.snelheid *= Math.exp(-3 * dt);
  // De kat is de enige die nog beweegt als het feest stilligt.
  tikKat(nu, dt);
  if (!maat.stil) {
    golf(nu);
    draaiTrommel();
    for (const d of deiners) d.style.setProperty('--klap', maat.klap.toFixed(3));
  }
  if (toneel) {
    toneel.teken(nu, dt);
    if (toneel.granaat.fase === 'lont' && !maat.stil) {
      const a = liederen.slop.audio;
      if ((!a.paused && a.currentTime >= 60.36) || nu - lontSinds > 2600) toneel.granaat.boem();
    }
  }
  if (maat.speelt) {
    const a = liederen[gekozen].audio;
    if (a.duration) {
      jukeSpoel.value = (a.currentTime / a.duration) * 1000;
      jukeSpoel.style.setProperty('--deel', `${(a.currentTime / a.duration) * 100}%`);
      jukeTijd.textContent = klok(a.currentTime);
    }
  }
  requestAnimationFrame(beeld);
}
window.addEventListener('scroll', leesScroll, { passive: true });
window.addEventListener('resize', () => {
  meetGolven();
  leesScroll();
});
leesScroll();
requestAnimationFrame(beeld);
