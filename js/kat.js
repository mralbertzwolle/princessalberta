// De kat. Hoe harder het feest, hoe chagrijniger hij wordt. Is hij er klaar mee,
// dan zet hij alles stil. De video draagt zijn eigen masker mee: kleur boven, masker onder.
import { bandstop, maat, rustig } from './muziek.js';

const vak = document.querySelector('#katstop');
const doek = vak.querySelector('canvas');
const spreuk = vak.querySelector('p');
const meter = document.querySelector('.kat');
const stemming = meter.querySelector('[data-stemming]');
const spreuken = ['Klaar?', 'Ik probeer hier te slapen.', 'Het is een doordeweekse dag.', 'Dit was vroeger een nette kroeg.', 'Niemand heeft mij iets gevraagd.'];
const standen = ['Kat verdraagt het', 'Kat zucht hoorbaar', 'Kat telt tot tien', 'Kat is er bijna klaar mee'];

let boos = 0.06;
let beurt = 0;
let vanzelf = 0;
let laatst = -1e9;
let hervat = null;
let einde = 0;
let stand = -1;

const video = document.createElement('video');
Object.assign(video, { muted: true, loop: true, playsInline: true, preload: 'none', src: 'assets/feest/kat.mp4' });
let gl = null;

function maakGl() {
  if (gl) return true;
  gl = doek.getContext('webgl', { premultipliedAlpha: true });
  if (!gl) return false;
  const schaduw = (soort, bron) => {
    const s = gl.createShader(soort);
    gl.shaderSource(s, bron);
    gl.compileShader(s);
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, schaduw(gl.VERTEX_SHADER, 'attribute vec2 a; varying vec2 u; void main(){ u = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }'));
  gl.attachShader(p, schaduw(gl.FRAGMENT_SHADER, `precision mediump float; varying vec2 u; uniform sampler2D v;
    void main(){ float m = smoothstep(.1, .9, texture2D(v, vec2(u.x, u.y * .5 + .001)).r);
      gl_FragColor = vec4(texture2D(v, vec2(u.x, clamp(u.y * .5 + .5, .503, 1.))).rgb * m, m); }`));
  gl.linkProgram(p);
  gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(p, 0, 'a');
  gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, w] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, w);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  return true;
}

// Feestpunten: springen, scrollen, klikken en muziek maken hem bozer.
export function porren(punten) {
  if (maat.stil) return;
  const rust = performance.now() - laatst < 25000 ? 0.3 : 1;
  boos = Math.min(1, boos + punten * rust);
}

export function stilzetten() {
  if (maat.stil) return;
  maat.stil = true;
  hervat = bandstop();
  laatst = performance.now();
  einde = laatst + 3600;
  spreuk.textContent = spreuken[beurt % spreuken.length];
  beurt += 1;
  document.documentElement.classList.add('stil');
  vak.hidden = false;
  if (maakGl()) video.play().catch(() => {});
  vak.classList.remove('weg');
}

let naStop = () => {};
export const bijHervatten = (f) => { naStop = f; };

function doorfeesten() {
  if (!maat.stil) return;
  maat.stil = false;
  boos = 0.12;
  laatst = performance.now();
  document.documentElement.classList.remove('stil');
  vak.classList.add('weg');
  setTimeout(() => {
    if (!maat.stil) {
      vak.hidden = true;
      video.pause();
    }
  }, 450);
  hervat?.();
  hervat = null;
  naStop();
}

vak.addEventListener('click', doorfeesten);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') doorfeesten(); });
meter.addEventListener('click', stilzetten);

export function tikKat(nu, dt) {
  if (maat.stil) {
    if (gl && video.readyState >= 2) {
      gl.viewport(0, 0, doek.width, doek.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      vak.classList.add('beeld');
    }
    if (nu > einde) doorfeesten();
    return;
  }
  boos = Math.max(0.06, boos - dt * (maat.speelt ? 0.003 : 0.02));
  meter.style.setProperty('--boos', boos.toFixed(3));
  meter.style.setProperty('--tril', (boos * boos * (0.4 + maat.klap)).toFixed(3));
  const s = Math.min(3, Math.floor(boos * 4));
  if (s !== stand) {
    stand = s;
    stemming.textContent = standen[s];
  }
  // Uit zichzelf hooguit drie keer per bezoek, met ruime tussenpozen.
  if (boos >= 1 && !rustig && vanzelf < 3 && nu - laatst > 45000) {
    vanzelf += 1;
    stilzetten();
  }
}
