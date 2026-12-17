// Muziek en maat. Alles op de site danst op `maat`: met muziek op de echte tellen van de opname,
// zonder muziek op een stille klok van 130 bpm.

export const rustig = window.matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).has('rustig');

export const maat = {
  tel: 0, // welke tel
  fase: 0, // 0..1 binnen de tel
  klap: 0, // 1 op de tel, daarna snel naar 0
  een: false, // is dit de eerste tel van de maat
  bas: 0, // gemeten lage tonen, 0..1
  speelt: false,
  stil: false, // de kat heeft het feest stilgezet
};

// Tempo en eerste tel zijn gemeten op de opnamen zelf.
const gegevens = {
  poes: { titel: 'Liever een poes dan een kater', periode: 0.4609, eerste: 0.0116, een: 3, hook: 94.9, hoes: 'assets/liever-een-poes-hoes.webp', spotify: 'https://open.spotify.com/album/2n3op654qBStRhDyao2nnY' },
  slop: { titel: 'Slop Grenade (Remix)', periode: 0.3544, eerste: 0.1509, een: 1, hook: 59.1, hoes: 'assets/slop-grenade-hoes.webp', spotify: 'https://open.spotify.com/album/7LBckxcVu4q8JlogLNyfd3' },
};

const luisteraars = { tel: [], regel: [], woord: [], stand: [] };
export const op = (soort, f) => luisteraars[soort].push(f);
const meld = (soort, ...a) => luisteraars[soort].forEach((f) => f(...a));

export const liederen = {};
export let actief = null;

let context = null;
let meter = null;
let spectrum = null;

for (const [id, g] of Object.entries(gegevens)) {
  const audio = document.querySelector(`audio[data-lied="${id}"]`);
  const regels = [...document.querySelectorAll(`#tekst-${id} li`)].map((li) => {
    const woorden = li.textContent.trim().split(/\s+/);
    const s = Number(li.dataset.s);
    const e = Number(li.dataset.e);
    let tijden = li.dataset.w?.split(' ').map(Number);
    if (!tijden || tijden.length !== woorden.length) {
      const totaal = woorden.reduce((n, w) => n + w.length + 1, 0);
      let voor = 0;
      tijden = woorden.map((w) => {
        const t = s + ((e - s) * voor) / totaal;
        voor += w.length + 1;
        return t;
      });
    }
    li.addEventListener('click', () => speel(id, s));
    return { li, s, e, woorden, tijden };
  });
  liederen[id] = { id, ...g, audio, regels, regel: -1, woord: -1, bezocht: false };
  audio.addEventListener('play', () => stand());
  audio.addEventListener('pause', () => stand());
  audio.addEventListener('ended', () => stand());
}

function stand() {
  maat.speelt = Boolean(actief && !actief.audio.paused);
  meld('stand', actief, maat.speelt);
  if ('mediaSession' in navigator && actief) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: actief.titel,
      artist: 'Princess Alberta',
      artwork: [{ src: actief.hoes, type: 'image/webp' }],
    });
  }
}

function ontgrendel() {
  if (context) {
    context.resume();
    return;
  }
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  context = new Context();
  meter = context.createAnalyser();
  meter.fftSize = 256;
  meter.smoothingTimeConstant = 0.6;
  spectrum = new Uint8Array(meter.frequencyBinCount);
  for (const lied of Object.values(liederen)) {
    context.createMediaElementSource(lied.audio).connect(meter);
  }
  meter.connect(context.destination);
  context.resume();
}

export function speel(id, vanaf) {
  const lied = liederen[id];
  ontgrendel();
  for (const ander of Object.values(liederen)) if (ander !== lied) ander.audio.pause();
  document.querySelectorAll('video[controls]').forEach((v) => v.pause());
  actief = lied;
  lied.audio.playbackRate = 1;
  // De eerste keer vallen we vlak voor het refrein in.
  if (typeof vanaf === 'number') lied.audio.currentTime = vanaf;
  else if (!lied.bezocht) lied.audio.currentTime = lied.hook;
  lied.bezocht = true;
  return lied.audio.play().catch(() => stand());
}

export const pauzeer = () => actief?.audio.pause();

// Een band die stilvalt: toonhoogte zakt mee.
export function bandstop() {
  const audio = actief?.audio;
  if (!audio || audio.paused) return () => {};
  audio.preservesPitch = false;
  const begin = performance.now();
  const zak = () => {
    const p = Math.min(1, (performance.now() - begin) / 650);
    audio.playbackRate = Math.max(0.1, 1 - p);
    if (p < 1) requestAnimationFrame(zak);
    else audio.pause();
  };
  zak();
  return () => {
    audio.preservesPitch = true;
    audio.playbackRate = 1;
    audio.play().catch(() => stand());
  };
}

let vorigeTel = -1;

export function tik(nu) {
  let periode = gegevens.poes.periode;
  let positie = nu / 1000;
  let eerste = 0;
  let eenTel = 0;
  if (maat.speelt) {
    ({ periode, eerste, een: eenTel } = actief);
    positie = actief.audio.currentTime;
    volgTekst(actief, positie);
  }
  const tellen = (positie - eerste) / periode;
  maat.tel = Math.floor(tellen);
  maat.fase = tellen - maat.tel;
  maat.een = (((maat.tel - eenTel) % 4) + 4) % 4 === 0;
  maat.klap = rustig || maat.stil ? 0 : Math.exp(-maat.fase * 4.5) * (maat.speelt ? 1 : 0.5);

  if (meter && maat.speelt) {
    meter.getByteFrequencyData(spectrum);
    maat.bas = (spectrum[1] + spectrum[2] + spectrum[3]) / 765;
  } else {
    maat.bas *= 0.9;
  }

  if (maat.tel !== vorigeTel) {
    vorigeTel = maat.tel;
    if (!maat.stil && !rustig) meld('tel', maat.tel, maat.een);
  }
}

function volgTekst(lied, t) {
  let i = -1;
  for (let n = 0; n < lied.regels.length && lied.regels[n].s <= t; n += 1) i = n;
  if (i >= 0 && t > lied.regels[i].e + 1.1) i = -1;
  if (i !== lied.regel) {
    lied.regels[lied.regel]?.li.classList.remove('nu');
    lied.regel = i;
    lied.woord = -1;
    lied.regels[i]?.li.classList.add('nu');
    meld('regel', lied, lied.regels[i] || null);
  }
  const regel = lied.regels[i];
  while (regel && lied.woord + 1 < regel.tijden.length && regel.tijden[lied.woord + 1] <= t) {
    lied.woord += 1;
    meld('woord', lied, regel, lied.woord);
  }
}
