// Het toneel: één vaste WebGL-laag achter de hele pagina.
// Zonnestralen en videomuur, dansende 3D-letters, een verenboa aan je cursor, confetti,
// de discogranaat en een storm van A4'tjes.
import {
  AmbientLight, BoxGeometry, BufferAttribute, CanvasTexture, Color, ConeGeometry, CylinderGeometry,
  DirectionalLight, DoubleSide, DynamicDrawUsage, ExtrudeGeometry, Group, InstancedBufferAttribute,
  InstancedMesh, LinearFilter, MathUtils, Mesh, MeshBasicMaterial, MeshPhysicalMaterial,
  MeshStandardMaterial, Object3D, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Raycaster, Scene,
  ShaderMaterial, ShapePath, SphereGeometry, SRGBColorSpace, TextureLoader, TorusGeometry, Vector2,
  Vector3, VideoTexture, WebGLRenderer,
} from '../vendor/three.min.js';
import letters from './letters.js';
import { maat, rustig } from './muziek.js';

const { clamp, lerp, smoothstep, degToRad } = MathUtils;
const rnd = (a, b) => a + Math.random() * (b - a);
const KLEUR = { fuchsia: '#c9105f', turkoois: '#2fbdd1', geel: '#ffc928', schuim: '#fff2d4', kroeg: '#2a0f12', kater: '#f0761c' };
const smal = Math.min(window.innerWidth, window.innerHeight) < 600;
const CAM = 12;

export const wijzer = { x: 0, y: 0, snelheid: 0, laatst: -1e9 }; // -1..1
export const bedrijf = { hero: 0, poes: 0, slop: 0, kijk: 0, contact: 0, kleur: 0 };

export function maakToneel(canvas, bij) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let dpr = Math.min(window.devicePixelRatio || 1, smal ? 2 : 1.75);
  renderer.setPixelRatio(dpr);
  const scene = new Scene();
  const camera = new PerspectiveCamera(35, 1, 0.1, 60);
  camera.position.z = CAM;
  const lader = new TextureLoader();
  const raster = new Raycaster();
  const wijs = new Vector2();
  let B = 1; // breedte en hoogte van het beeld op z = 0
  let H = 1;
  let staand = false;

  // ---------- licht en weerspiegeling ----------
  scene.add(new AmbientLight('#fff0e0', 0.75));
  const zon = new DirectionalLight('#fff6e8', 1.75);
  zon.position.set(-4, 7, 9);
  scene.add(zon);
  {
    const kamer = new Scene();
    kamer.background = new Color('#c23a78');
    const vlak = (kleur, sterkte, x, y, z, b, h) => {
      const m = new Mesh(new PlaneGeometry(b, h), new MeshBasicMaterial({ color: new Color(kleur).multiplyScalar(sterkte), side: DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      kamer.add(m);
    };
    vlak('#ffffff', 9, 0, 9, 3, 9, 4);
    vlak('#ffc928', 5, -9, 2, 2, 3, 9);
    vlak('#2fbdd1', 6, 9, 1, 2, 3, 9);
    vlak('#ff2f86', 5, 0, -8, 4, 12, 3);
    vlak('#ffffff', 6, -4, 3, 9, 1.2, 6);
    vlak('#f0761c', 4, 6, 5, -7, 5, 5);
    vlak('#ffffff', 8, 5, -2, 8, 1.5, 3);
    vlak('#ffffff', 7, -7, -3, 5, 2, 2);
    vlak('#2fbdd1', 5, 1, -7, 7, 6, 2);
    vlak('#ffc928', 5, 4, 6, 7, 2, 2);
    const pmrem = new PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(kamer, 0.02).texture;
    pmrem.dispose();
  }

  // ---------- achtergrond: zonnestralen, kleurwissel en videomuur ----------
  const muurVideo = document.createElement('video');
  Object.assign(muurVideo, { muted: true, loop: true, playsInline: true, preload: 'none', src: 'assets/feest/kroegmuur.mp4' });
  const muurBeeld = new VideoTexture(muurVideo);
  muurBeeld.minFilter = LinearFilter;
  muurBeeld.generateMipmaps = false;
  const decors = [
    [KLEUR.fuchsia, '#b40b53'], ['#8e1230', '#7a0e28'], [KLEUR.turkoois, '#25aabd'], [KLEUR.geel, '#ffbb0f'], [KLEUR.kater, '#e56710'],
  ].map((paar) => paar.map((k) => new Color().setStyle(k, '')));
  const fond = new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uMaat: { value: new Vector2(1, 1) }, uTijd: { value: 0 }, uKlap: { value: 0 }, uDraai: { value: 0 },
      uA: { value: new Color() }, uB: { value: new Color() }, uC: { value: new Color() }, uD: { value: new Color() },
      uWissel: { value: 0 }, uMuur: { value: 0 }, uPanelen: { value: 3 }, uClips: { value: new Vector3(0, 4, 2) },
      uTrucs: { value: new Vector3(0, 0, 0) }, uVideo: { value: muurBeeld }, uSchok: { value: 9 }, uMidden: { value: new Vector2(0, 0) },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform vec2 uMaat, uMidden; uniform vec3 uA, uB, uC, uD, uClips, uTrucs;
      uniform float uTijd, uKlap, uDraai, uWissel, uMuur, uPanelen, uSchok;
      uniform sampler2D uVideo;
      const float TAU = 6.2831853;
      vec3 stralen(vec2 p, vec3 a, vec3 b){
        float r = length(p), h = atan(p.y, p.x);
        float s = sin(h * 11. + uDraai + sin(r * 2.5 - uTijd * .8) * .12);
        vec3 k = mix(a, b, smoothstep(-.02, .02, s));
        vec2 g = fract(p * 17.) - .5;
        float stip = smoothstep(.5, .44, length(g) / (.12 + .42 * smoothstep(.35, 1.5, r) + uKlap * .1));
        return mix(k, b * .9, stip * .55);
      }
      vec3 uitMuur(float clip, vec2 uv){
        vec2 cel = vec2(mod(clip, 3.), 2. - floor(clip / 3.));
        return texture2D(uVideo, (cel + clamp(uv, .004, .996)) / 3.).rgb;
      }
      float kies(vec3 v, float i){ return i < .5 ? v.x : i < 1.5 ? v.y : v.z; }
      void main(){
        float verh = uMaat.x / uMaat.y;
        vec2 p = (vUv - .5) * vec2(verh, 1.) * 2.;
        // schokgolf van de granaat buigt het hele beeld
        float d = length(p - uMidden), golf = exp(-pow((d - uSchok) * 4.5, 2.));
        vec2 buig = normalize(p - uMidden + 1e-4) * golf * .16;
        p -= buig;
        vec3 k = stralen(p, uA, uB);
        // nieuwe kleur komt als een ster naar buiten
        float h = atan(p.y, p.x), r = length(p);
        float rand = uWissel * (verh + 1.6) * (1. + .12 * sin(h * 14. + uTijd * 2.));
        float in2 = step(r, rand) * step(.001, uWissel);
        k = mix(k, stralen(p, uC, uD), in2);
        k = mix(k, vec3(1., .95, .83), in2 * smoothstep(rand - .05, rand - .045, r) * step(uWissel, .999));
        // videomuur met schuine panelen
        if (uMuur > .001) {
          vec2 q = vUv + buig * .5;
          float scheef = .1 * step(1.5, uPanelen);
          float sx = (q.x + (q.y - .5) * scheef + scheef * .5) / (1. + scheef) * uPanelen;
          float i = clamp(floor(sx), 0., uPanelen - 1.);
          float op = uMuur * 1.5 - i * .2;
          float bal = mod(i, 2.) < .5 ? q.y : 1. - q.y;
          if (bal < op) {
            vec2 u = vec2(sx - i, q.y);
            float paneel = uMaat.x / uPanelen / uMaat.y, film = 9. / 16.;
            vec2 schaal = paneel > film ? vec2(1., film / paneel) : vec2(paneel / film, 1.);
            float truc = kies(uTrucs, i);
            vec2 c = (u - .5) * (1. - .09 * uKlap);
            if (truc > 1.5) c.x = abs(c.x) - .22;
            vec2 w = c * schaal + vec2(.5, paneel > film ? .62 : .5);
            float clip = kies(uClips, i), s = .012 * uKlap;
            vec3 v = vec3(uitMuur(clip, w + vec2(s, 0.)).r, uitMuur(clip, w).g, uitMuur(clip, w - vec2(s, 0.)).b);
            if (truc > .5 && truc < 1.5) {
              float l = smoothstep(.05, .72, dot(v, vec3(.3, .59, .11)));
              vec2 g = fract(mat2(.8, -.6, .6, .8) * gl_FragCoord.xy / (uMaat.y / 125.)) - .5;
              float st = smoothstep(.06, -.06, length(g) - sqrt(l) * .74);
              v = mix(i < 1.5 ? vec3(.79, .06, .37) : vec3(.16, .06, .07), i < .5 ? vec3(1., .79, .16) : vec3(1., .95, .83), st);
            }
            k = v * .88;
            float naad = min(fract(sx), 1. - fract(sx));
            if (uPanelen > 1.5 && naad < .011) k = vec3(1., .95, .83);
          }
          if (abs(bal - op) < .012) k = vec3(1., .79, .16);
        }
        k += golf * vec3(1., .9, .6) * .55;
        gl_FragColor = vec4(k, 1.);
      }`,
  });
  const fondMesh = new Mesh(new PlaneGeometry(2, 2), fond);
  fondMesh.frustumCulled = false;
  fondMesh.renderOrder = -10;
  scene.add(fondMesh);

  // ---------- stickers: foto's die meedeinen ----------
  function sticker(src, klaar) {
    const mat = new ShaderMaterial({
      transparent: true,
      uniforms: { uBeeld: { value: null }, uTijd: { value: 0 }, uKlap: { value: 0 }, uZwier: { value: 1 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv; uniform float uTijd, uKlap, uZwier;
        void main(){
          vUv = uv; vec3 p = position; float h = uv.y;
          p.x += (sin(uTijd * 1.6 + h * 3.5) * .018 * h + sin(uTijd * 5. + uv.x * 9.) * .004 * h) * uZwier;
          p.y = (p.y + .5) * (1. + .045 * uKlap) - .5; p.x *= 1. - .022 * uKlap;
          p.z += sin(uv.x * 3.14) * .12;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: 'varying vec2 vUv; uniform sampler2D uBeeld; void main(){ vec4 k = texture2D(uBeeld, vUv); if (k.a < .02) discard; gl_FragColor = k; }',
    });
    const mesh = new Mesh(new PlaneGeometry(1, 1, 20, 20), mat);
    mesh.visible = false;
    mesh.userData = { verh: 1, klaar: false };
    lader.load(src, (t) => {
      t.anisotropy = 4;
      mat.uniforms.uBeeld.value = t;
      mesh.userData.verh = t.image.width / t.image.height;
      mesh.userData.klaar = true;
      plaats();
      klaar?.();
    });
    return mesh;
  }

  // ---------- opening: letters, Alberta en de kat ----------
  const opening = new Group();
  scene.add(opening);
  const alberta = sticker('assets/feest/alberta-en-kat.webp', bij.klaar);
  opening.add(alberta);
  const voorkant = new MeshPhysicalMaterial({ color: KLEUR.schuim, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.32 });
  const zijkant = new MeshPhysicalMaterial({ color: KLEUR.kater, roughness: 0.3, clearcoat: 1, envMapIntensity: 0.9 });
  const vormen = {};
  function letterVorm(teken) {
    if (vormen[teken]) return vormen[teken];
    const pad = new ShapePath();
    for (const [c, ...a] of letters[teken].p) {
      if (c === 'M') pad.moveTo(...a);
      else if (c === 'L') pad.lineTo(...a);
      else if (c === 'Q') pad.quadraticCurveTo(...a);
      else pad.bezierCurveTo(...a);
    }
    const g = new ExtrudeGeometry(pad.toShapes(), { depth: 0.16, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.012, bevelSegments: 4, curveSegments: 7 });
    g.translate(-letters[teken].b / 2, -0.35, -0.1);
    vormen[teken] = g;
    return g;
  }
  const alleLetters = [];
  function woord(tekst, rij) {
    const groep = new Group();
    let x = 0;
    const breed = [...tekst].reduce((n, t) => n + letters[t].b, 0);
    [...tekst].forEach((t, i) => {
      const m = new Mesh(letterVorm(t), [voorkant, zijkant]);
      const b = letters[t].b;
      m.userData = {
        thuis: new Vector3(x + b / 2 - breed / 2, 0, 0), plek: new Vector3(0, rustig ? 0 : 5 + i * 0.5 + rij * 2, 0), vaart: new Vector3(),
        draai: new Vector3(rnd(-1, 1), rnd(-1, 1), rustig ? 0 : rnd(-1.5, 1.5)), draaivaart: new Vector3(), wacht: 0.15 + i * 0.07 + rij * 0.28, i, rij, weg: new Vector3(rnd(-1, 1), rnd(0.2, 1.4), rnd(0.5, 2)), geraakt: 0,
      };
      if (rustig) m.userData.draai.set(0, 0, 0);
      x += b;
      groep.add(m);
      alleLetters.push(m);
    });
    groep.userData.breed = breed;
    opening.add(groep);
    return groep;
  }
  const princess = woord('Princess', 0);
  const albertaNaam = woord('Alberta', 1);
  let doekOpen = -1;

  // ---------- confetti ----------
  const pop = new Object3D();
  const AANTAL = smal ? 260 : 460;
  const confetti = new InstancedMesh(new PlaneGeometry(0.1, 0.14), new MeshBasicMaterial({ side: DoubleSide }), AANTAL);
  confetti.frustumCulled = false;
  confetti.instanceMatrix.setUsage(DynamicDrawUsage);
  const snippers = Array.from({ length: AANTAL }, (_, i) => {
    confetti.setColorAt(i, new Color([KLEUR.geel, KLEUR.turkoois, KLEUR.schuim, '#ff4b94', KLEUR.kater][i % 5]));
    const los = i < AANTAL * 0.35;
    return { los, p: new Vector3(rnd(-8, 8), rnd(-5, 5), rnd(-3, 4)), v: new Vector3(0, -rnd(0.5, 1.2), 0), r: new Vector3(rnd(0, 6), rnd(0, 6), rnd(0, 6)), s: los ? 1 : 0, f: rnd(0, 9) };
  });
  scene.add(confetti);
  let volgendeSnipper = Math.floor(AANTAL * 0.35);
  function knal(x, y, n = 60, kracht = 5) {
    if (rustig) return;
    for (let i = 0; i < n; i += 1) {
      const s = snippers[volgendeSnipper];
      volgendeSnipper += 1;
      if (volgendeSnipper >= AANTAL) volgendeSnipper = Math.floor(AANTAL * 0.35);
      const h = rnd(0, Math.PI * 2);
      const k = rnd(0.3, 1) * kracht;
      s.p.set(x, y, rnd(0.5, 1.5));
      s.v.set(Math.cos(h) * k, Math.sin(h) * k + kracht * 0.5, rnd(-1, 3));
      s.s = rnd(1, 1.7);
    }
  }

  // ---------- verenboa ----------
  const KNOPEN = 48;
  const VEREN = smal ? 1500 : 3400;
  const knoop = Array.from({ length: KNOPEN }, (_, i) => new Vector3(-9 - i * 0.16, 3, 1.5));
  const oud = knoop.map((k) => k.clone());
  function veerBeeld() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const x = c.getContext('2d');
    x.lineCap = 'round';
    // Losse baarden met lucht ertussen, donzig onderaan en rafelig aan de top.
    for (let i = 0; i < 92; i += 1) {
      const t = i / 92;
      const y = 250 - t * 214;
      const lang = Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.16)) * 52 + 6;
      for (const kant of [-1, 1]) {
        const l = lang * rnd(0.6, 1.12);
        x.strokeStyle = '#fff';
        x.lineWidth = rnd(1.1, 2.1);
        x.beginPath();
        x.moveTo(64, y);
        x.bezierCurveTo(64 + kant * l * 0.4, y + rnd(-2, 4), 64 + kant * l * 0.8, y - l * 0.35, 64 + kant * l, y - l * rnd(0.5, 0.95));
        x.stroke();
      }
    }
    x.strokeStyle = '#fff';
    x.lineWidth = 2.4;
    x.beginPath();
    x.moveTo(64, 254);
    x.quadraticCurveTo(60, 130, 66, 20);
    x.stroke();
    return new CanvasTexture(c);
  }
  const veerGeo = new PlaneGeometry(1, 1, 1, 5);
  veerGeo.translate(0, 0.5, 0);
  {
    const a = new Float32Array(VEREN * 4);
    const k = new Float32Array(VEREN);
    for (let i = 0; i < VEREN; i += 1) {
      a[i * 4] = Math.random();
      a[i * 4 + 1] = rnd(0, Math.PI * 2);
      a[i * 4 + 2] = rnd(0.4, 1.15);
      a[i * 4 + 3] = Math.random();
      k[i] = clamp(Math.sin(a[i * 4] * 22) * 1.6 + rnd(-0.75, 0.75), 0, 1);
    }
    veerGeo.setAttribute('aVeer', new InstancedBufferAttribute(a, 4));
    veerGeo.setAttribute('aBlauw', new InstancedBufferAttribute(k, 1));
  }
  const veerMat = new ShaderMaterial({
    side: DoubleSide,
    alphaToCoverage: true,
    uniforms: { uKnoop: { value: knoop }, uTijd: { value: 0 }, uKlap: { value: 0 }, uVeer: { value: veerBeeld() }, uDik: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec4 aVeer; attribute float aBlauw;
      uniform vec3 uKnoop[${KNOPEN}]; uniform float uTijd, uKlap, uDik;
      varying vec2 vUv; varying float vBlauw, vLicht, vDiep;
      void main(){
        vUv = uv; vBlauw = aBlauw;
        float f = aVeer.x * ${(KNOPEN - 1.001).toFixed(3)}; int i = int(floor(f));
        vec3 a = uKnoop[i], b = uKnoop[i + 1], c = mix(a, b, fract(f));
        vec3 t = normalize(b - a + vec3(1e-4, 0., 0.));
        vec3 n = normalize(cross(t, vec3(.13, .31, .94))), o = cross(t, n);
        float w = aVeer.y + sin(uTijd * 2. + aVeer.w * 40.) * .22;
        vec3 r = cos(w) * n + sin(w) * o;
        float eind = smoothstep(0., .03, aVeer.x) * smoothstep(1., .86, aVeer.x);
        float lang = .5 * aVeer.z * uDik * (1. + uKlap * .3) * (.45 + .55 * eind);
        vec3 op = normalize(r + t * (.15 + aVeer.w * .5)), zij = normalize(cross(op, vec3(0., 0., 1.)) + o * (aVeer.w - .5) * 1.4);
        float y = position.y;
        vec3 p = c + op * y * lang + zij * position.x * lang * .42;
        p += (t * .3 + vec3(0., -.2, 0.)) * y * y * lang;
        p += vec3(sin(uTijd * 4. + aVeer.w * 50. + y * 2.), cos(uTijd * 3.3 + aVeer.w * 60.), 0.) * .035 * y;
        vLicht = .5 + .5 * dot(r, normalize(vec3(-.4, .7, .6))); vDiep = y;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying float vBlauw, vLicht, vDiep; uniform sampler2D uVeer;
      void main(){
        float a = texture2D(uVeer, vUv).a * 1.5; if (a < .3) discard;
        vec3 k = mix(vec3(.95, .06, .46), vec3(.05, .72, .86), vBlauw);
        k *= mix(.3, 1.1, vDiep) * mix(.5, 1.22, vLicht);
        k += pow(vDiep, 3.) * vLicht * .22;
        gl_FragColor = vec4(k, smoothstep(.3, .85, a));
      }`,
  });
  const boa = new InstancedMesh(veerGeo, veerMat, VEREN);
  boa.frustumCulled = false;
  scene.add(boa);
  const doel = new Vector3();
  const hulp = new Vector3();
  function beweegBoa(nu, dt) {
    const eigen = nu - wijzer.laatst > 2600;
    const t = nu / 1000;
    if (eigen) doel.set(Math.sin(t * 0.55) * B * 0.42, Math.sin(t * 0.83 + 1) * H * 0.3, 1.6 + Math.sin(t * 0.4) * 0.9);
    else doel.set(wijzer.x * B * 0.44, wijzer.y * H * 0.44, 1.7);
    const trek = 1 - Math.exp(-dt * (eigen ? 1.6 : 9));
    knoop[0].lerp(doel, trek);
    for (let i = 1; i < KNOPEN; i += 1) {
      const k = knoop[i];
      hulp.copy(k).sub(oud[i]).multiplyScalar(0.972);
      oud[i].copy(k);
      k.add(hulp);
      k.y -= 3.2 * dt * dt;
      k.x += Math.sin(t * 1.4 + i * 0.35) * 0.0034;
      k.y += Math.cos(t * 1.15 + i * 0.28) * 0.0036;
      k.z += Math.cos(t * 1.1 + i * 0.3) * 0.002;
    }
    const stap = staand ? 0.11 : 0.2;
    for (let ronde = 0; ronde < 5; ronde += 1) {
      for (let i = 1; i < KNOPEN; i += 1) {
        hulp.copy(knoop[i]).sub(knoop[i - 1]);
        const af = hulp.length() || 1e-4;
        hulp.multiplyScalar((af - stap) / af);
        if (i === 1) knoop[i].sub(hulp);
        else {
          hulp.multiplyScalar(0.5);
          knoop[i].sub(hulp);
          knoop[i - 1].add(hulp);
        }
      }
    }
  }

  // ---------- discogranaat ----------
  const granaat = new Group();
  granaat.visible = false;
  scene.add(granaat);
  const bol = new Group();
  granaat.add(bol);
  const goud = new MeshStandardMaterial({ color: '#ffc21f', metalness: 1, roughness: 0.16, envMapIntensity: 1.5 });
  {
    const tegels = [];
    for (let r = 0; r < 15; r += 1) {
      const b = degToRad(-80 + (160 / 14) * r);
      const n = Math.max(6, Math.round(Math.cos(b) * 30));
      for (let i = 0; i < n; i += 1) tegels.push([b, (i / n) * Math.PI * 2]);
    }
    const spiegel = new InstancedMesh(new BoxGeometry(0.2, 0.2, 0.05), new MeshStandardMaterial({ metalness: 1, roughness: 0.05, envMapIntensity: 1.5 }), tegels.length);
    tegels.forEach(([b, l], i) => {
      pop.position.set(Math.cos(b) * Math.cos(l), Math.sin(b) * 1.22, Math.cos(b) * Math.sin(l));
      pop.lookAt(pop.position.x * 2, pop.position.y * 1.7, pop.position.z * 2);
      pop.rotateX(rnd(-0.06, 0.06));
      pop.rotateY(rnd(-0.06, 0.06));
      pop.updateMatrix();
      spiegel.setMatrixAt(i, pop.matrix);
      spiegel.setColorAt(i, new Color(['#ffffff', '#ffe9f2', '#ff6aa8', '#ffffff', '#8fe9f5', '#ffd85e'][Math.floor(Math.random() * 6)]));
    });
    const kern = new Mesh(new SphereGeometry(0.98, 32, 24), new MeshStandardMaterial({ color: '#3a0a20', roughness: 0.6 }));
    kern.scale.y = 1.2;
    bol.add(spiegel, kern);
    const nek = new Mesh(new CylinderGeometry(0.34, 0.42, 0.42, 32), goud);
    nek.position.y = 1.36;
    const kop = new Mesh(new CylinderGeometry(0.27, 0.27, 0.34, 32), goud);
    kop.position.y = 1.7;
    const beugel = new Mesh(new BoxGeometry(0.22, 1.9, 0.07), goud);
    beugel.position.set(0.98, 0.95, 0);
    beugel.rotation.set(0, Math.PI / 2, 0);
    beugel.rotation.x = 0.1;
    const brug = new Mesh(new BoxGeometry(1.05, 0.08, 0.22), goud);
    brug.position.set(0.5, 1.9, 0);
    const kroon = new Group();
    kroon.position.y = 2.02;
    const band = new Mesh(new CylinderGeometry(0.4, 0.36, 0.16, 32, 1, true), goud);
    band.material.side = DoubleSide;
    kroon.add(band);
    for (let i = 0; i < 8; i += 1) {
      const h = (i / 8) * Math.PI * 2;
      const punt = new Mesh(new ConeGeometry(0.1, 0.36, 12), goud);
      punt.position.set(Math.cos(h) * 0.39, 0.24, Math.sin(h) * 0.39);
      const steen = new Mesh(new SphereGeometry(0.06, 14, 10), new MeshStandardMaterial({ color: i % 2 ? '#ff2f86' : '#2fd5ea', roughness: 0.1, metalness: 0.3 }));
      steen.position.set(Math.cos(h) * 0.39, 0.45, Math.sin(h) * 0.39);
      kroon.add(punt, steen);
    }
    granaat.add(nek, kop, beugel, brug, kroon);
  }
  const pin = new Group();
  {
    const ring = new Mesh(new TorusGeometry(0.42, 0.06, 16, 48), goud);
    ring.position.x = -0.78;
    const staaf = new Mesh(new CylinderGeometry(0.045, 0.045, 0.75, 12), goud);
    staaf.rotation.z = Math.PI / 2;
    pin.add(ring, staaf);
    pin.position.set(-0.3, 1.7, 0);
    granaat.add(pin);
  }
  const pinThuis = pin.position.clone();
  const pinTrek = new Vector2();
  let pinVast = false;
  let granaatFase = 'scherp'; // scherp, lont, boem
  let boemTijd = 0;

  // ---------- papierstorm ----------
  function papierBeeld() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 724;
    const x = c.getContext('2d');
    const koppen = ['Strategie 2027', 'Risicoanalyse', 'Belscript v12', 'Zie bijlage'];
    koppen.forEach((kop, i) => {
      const l = (i % 2) * 512;
      const b = Math.floor(i / 2) * 362;
      x.save();
      x.translate(l, b);
      x.fillStyle = '#fffdf7';
      x.fillRect(0, 0, 512, 362);
      x.translate(512, 0);
      x.rotate(Math.PI / 2);
      x.fillStyle = [KLEUR.fuchsia, KLEUR.kroeg, KLEUR.kater, KLEUR.turkoois][i];
      x.font = '800 46px "Albert Sans", sans-serif';
      x.fillText(kop, 26, 70);
      x.fillStyle = '#b9b2ab';
      for (let r = 0; r < 15; r += 1) if (i % 2 || r < 5 || r > 11) x.fillRect(26, 104 + r * 25, r % 4 === 3 ? 150 : rnd(240, 308), 9);
      if (!(i % 2)) [60, 110, 85, 150].forEach((h, n) => {
        x.fillStyle = [KLEUR.turkoois, KLEUR.geel, KLEUR.fuchsia, KLEUR.kater][n];
        x.fillRect(40 + n * 68, 400 - h, 46, h);
      });
      x.restore();
    });
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  const VELLEN = smal ? 170 : 380;
  const papierGeo = new PlaneGeometry(1.06, 0.75, 4, 1);
  papierGeo.rotateZ(-Math.PI / 2);
  {
    const p = papierGeo.attributes.position;
    for (let i = 0; i < p.count; i += 1) p.setZ(i, Math.sin(p.getY(i) * 3) * 0.1);
    papierGeo.computeVertexNormals();
    const a = new Float32Array(VELLEN * 2);
    for (let i = 0; i < VELLEN; i += 1) a.set([(i % 2) * 0.5, (Math.floor(i / 2) % 2) * 0.5], i * 2);
    papierGeo.setAttribute('aVel', new InstancedBufferAttribute(a, 2));
  }
  const papierMat = new MeshStandardMaterial({ map: papierBeeld(), side: DoubleSide, roughness: 0.9, envMapIntensity: 0.12 });
  papierMat.onBeforeCompile = (s) => {
    s.vertexShader = `attribute vec2 aVel; varying vec4 vVel;\n${s.vertexShader}`.replace('#include <uv_vertex>', '#include <uv_vertex>\nvVel = vec4(uv, aVel);');
    s.fragmentShader = `varying vec4 vVel;\n${s.fragmentShader}`.replace('#include <map_fragment>', `
      vec2 vel = vec2(vVel.x, gl_FrontFacing ? vVel.y : 1. - vVel.y) * .5 + vVel.zw;
      diffuseColor *= texture2D(map, vel);`);
  };
  const papier = new InstancedMesh(papierGeo, papierMat, VELLEN);
  papier.frustumCulled = false;
  papier.visible = false;
  papier.instanceMatrix.setUsage(DynamicDrawUsage);
  scene.add(papier);
  const vellen = Array.from({ length: VELLEN }, () => ({ p: new Vector3(0, -99, 0), v: new Vector3(), r: new Vector3(rnd(0, 6), rnd(0, 6), rnd(0, 6)), w: new Vector3(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)), f: rnd(0, 9), s: rnd(0.75, 1.15) }));
  const directeur = sticker('assets/feest/directeur.webp');
  const ster = sticker('assets/feest/alberta-staat.webp');
  scene.add(directeur, ster);
  let duoOp = 0;
  let duoVaart = 0;

  function boem() {
    if (granaatFase === 'boem') return;
    granaatFase = 'boem';
    boemTijd = performance.now();
    papier.visible = true;
    fond.uniforms.uSchok.value = 0;
    fond.uniforms.uMidden.value.set((granaat.position.x / H) * 2, (granaat.position.y / H) * 2);
    for (const v of vellen) {
      const h = rnd(0, Math.PI * 2);
      const k = rnd(3, 17);
      v.p.set(granaat.position.x + rnd(-0.4, 0.4), granaat.position.y + rnd(-0.4, 0.4), 0);
      v.v.set(Math.cos(h) * k, Math.sin(h) * k + 3, rnd(-8, 9));
    }
    knal(granaat.position.x, granaat.position.y, 150, 9);
    bij.boem?.();
  }
  const opnieuw = () => {
    granaatFase = 'scherp';
    pinTrek.set(0, 0);
    papier.visible = false;
  };

  // ---------- plaatsing ----------
  function plaats() {
    const u = alberta.userData;
    const zet = (g, em, y, z) => {
      const f = (CAM - z) / CAM;
      g.scale.setScalar(em * f);
      g.position.set(0, y * f, z);
    };
    if (staand) {
      zet(princess, (B * 0.95) / princess.userData.breed, H * 0.335, -0.9);
      zet(albertaNaam, (B * 0.95) / albertaNaam.userData.breed, -H * 0.115, 1.1);
      const h = Math.min(H * 0.43, (B * 1.25) / u.verh);
      alberta.scale.set(h * u.verh, h, 1);
      alberta.position.set(B * 0.05, H * 0.1, 0);
    } else {
      const em = Math.min((B * 0.9) / princess.userData.breed, H * 0.4);
      zet(princess, em, H * 0.5 - 0.62 - em * 0.36, -1);
      zet(albertaNaam, em * 0.8, -H * 0.5 + 1.72 + em * 0.28, 1.2);
      const h = H * 0.69;
      alberta.scale.set(h * u.verh, h, 1);
      alberta.position.set(0.15, -H * 0.5 + h * 0.5 + 0.35, 0);
    }
    alberta.userData.y = alberta.position.y;
    const dh = staand ? H * 0.5 : H * 0.86;
    for (const s of [directeur, ster]) s.scale.set(dh * s.userData.verh, dh, 1);
  }
  function maten() {
    const w = window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    H = 2 * CAM * Math.tan(degToRad(35 / 2));
    B = H * camera.aspect;
    staand = camera.aspect < 0.85;
    fond.uniforms.uMaat.value.set(w * dpr, h * dpr);
    fond.uniforms.uPanelen.value = camera.aspect < 0.8 ? 1 : camera.aspect < 1.25 ? 2 : 3;
    veerMat.uniforms.uDik.value = staand ? 0.62 : 1;
    plaats();
  }
  window.addEventListener('resize', maten);
  maten();

  // ---------- op de tel ----------
  const clips = [0, 4, 2];
  function opTel(tel, een) {
    alleLetters.forEach((m) => {
      const u = m.userData;
      if ((u.i + u.rij + tel) % 2 === 0) {
        u.vaart.y += maat.speelt ? 2.3 : 1.15;
        u.draaivaart.z += (u.i % 2 ? 1 : -1) * (maat.speelt ? 1.5 : 0.7);
      }
    });
    // De muur knipt op de maat: om de beurt een ander paneel.
    if (tel % (maat.speelt ? 2 : 4) === 0) {
      const i = Math.floor(tel / 2) % 3;
      let n = Math.floor(Math.random() * 9);
      while (clips.some((k) => k % 8 === n % 8)) n = (n + 1) % 9; // 0 en 8 zijn allebei Alberta
      clips[i] = n;
      fond.uniforms.uClips.value.fromArray(clips);
      if (maat.speelt) fond.uniforms.uTrucs.value.setComponent(i, [0, 0, 1, 2, 0][Math.floor(Math.random() * 5)]);
    }
    if (een && maat.speelt && (bedrijf.poes > 0.1 || bedrijf.slop > 0.1)) knal(rnd(-B / 2, B / 2), -H / 2, 18, 8);
  }

  // Letter onder de cursor krijgt een zwiep.
  function raak(kracht) {
    if (bedrijf.hero > 0.7) return false;
    wijs.set(wijzer.x, wijzer.y);
    raster.setFromCamera(wijs, camera);
    const hit = raster.intersectObjects(alleLetters, false)[0];
    if (!hit) return false;
    const u = hit.object.userData;
    const nu = performance.now();
    if (nu - u.geraakt < 260 && kracht < 2) return false;
    u.geraakt = nu;
    u.vaart.add(hulp.set(rnd(-2, 2), 3, rnd(1, 3)).multiplyScalar(kracht));
    u.draaivaart.add(hulp.set(rnd(-5, 5), rnd(5, 9) * (Math.random() < 0.5 ? -1 : 1), rnd(-3, 3)).multiplyScalar(kracht));
    return true;
  }

  // ---------- elk beeldje ----------
  const kA = new Color();
  let tijd = 0;
  let traag = 0;
  let gemeten = 0;
  const pinScherm = new Vector3();
  function teken(nu, dt) {
    const stil = maat.stil;
    const d = stil ? 0 : dt;
    tijd += d;
    const klap = maat.klap;

    // fond
    const f = fond.uniforms;
    f.uTijd.value = tijd;
    f.uKlap.value = klap;
    f.uDraai.value += d * (0.5 + klap * 2.4 + wijzer.snelheid * 1.5);
    const van = Math.min(4, Math.floor(bedrijf.kleur));
    const naar = Math.min(4, van + 1);
    f.uA.value.copy(decors[van][0]);
    f.uB.value.copy(decors[van][1]);
    f.uC.value.copy(decors[naar][0]);
    f.uD.value.copy(decors[naar][1]);
    f.uWissel.value = smoothstep(bedrijf.kleur - van, 0, 1);
    f.uSchok.value += d * 3.2;
    const muur = bedrijf.poes;
    f.uMuur.value = muur;
    if (muur > 0.001 && !stil) {
      if (muurVideo.paused && !rustig) muurVideo.play().catch(() => {});
    } else if (!muurVideo.paused) muurVideo.pause();

    // camera leunt mee met de cursor en duikt bij het scrollen de kroon van de kat in
    const duik = smoothstep(bedrijf.hero, 0.45, 1);
    camera.position.x = lerp(camera.position.x, wijzer.x * 0.55, 0.06);
    camera.position.y = lerp(camera.position.y, wijzer.y * 0.35, 0.06);
    camera.position.z = CAM - klap * 0.14 - duik * 3;
    camera.lookAt(0, 0, 0);

    // opening
    opening.visible = bedrijf.poes < 0.98;
    if (opening.visible) {
      const sinds = doekOpen < 0 ? 0 : (nu - doekOpen) / 1000;
      const weg = smoothstep(bedrijf.hero, 0.12, 1.25);
      for (const m of alleLetters) {
        const u = m.userData;
        if (doekOpen >= 0 && sinds > u.wacht && d) {
          const s = Math.min(d, 0.03);
          u.vaart.addScaledVector(u.plek, -130 * s).multiplyScalar(Math.exp(-7.5 * s));
          u.plek.addScaledVector(u.vaart, s);
          u.draaivaart.addScaledVector(u.draai, -95 * s).multiplyScalar(Math.exp(-5 * s));
          u.draai.addScaledVector(u.draaivaart, s);
        }
        m.position.copy(u.thuis).add(hulp.copy(u.plek).multiplyScalar(0.5));
        m.position.x += (u.thuis.x * 1.6 + u.weg.x) * weg;
        m.position.y += (u.rij ? -1 : 1) * u.weg.y * 1.6 * weg;
        m.position.z += u.weg.z * 1.3 * weg;
        m.rotation.set(u.draai.x * 0.6 + weg * u.weg.y * 3, u.draai.y + wijzer.x * 0.16 + weg * u.weg.x * 4, u.draai.z * 0.35 + weg * u.weg.x * 2);
      }
      alberta.visible = alberta.userData.klaar && doekOpen >= 0;
      const opkomst = rustig ? 1 : clamp((sinds - 0.25) / 0.75, 0, 1);
      const veer = 1 - Math.exp(-5.5 * opkomst) * Math.cos(opkomst * 10) * (1 - opkomst);
      alberta.position.y = alberta.userData.y - (1 - veer) * H - duik * H * 1.1;
      alberta.position.x = (staand ? B * 0.05 : 0.15) - wijzer.x * 0.12;
      alberta.rotation.z = Math.sin(tijd * 1.7) * 0.012;
      alberta.material.uniforms.uTijd.value = tijd;
      alberta.material.uniforms.uKlap.value = klap;
    }

    // confetti
    for (let i = 0; i < AANTAL; i += 1) {
      const s = snippers[i];
      if (d) {
        s.p.addScaledVector(s.v, d);
        s.r.x += d * (2 + s.f * 0.3);
        s.r.y += d * 2.4;
        if (s.los) {
          s.p.x += Math.sin(tijd * 1.3 + s.f) * 0.005;
          if (s.p.y < -H * 0.62) s.p.set(rnd(-B, B) * 0.6, H * 0.62, rnd(-3, 4));
        } else if (s.s > 0) {
          s.v.multiplyScalar(Math.exp(-1.4 * d));
          s.v.y -= 5.5 * d;
          if (s.p.y < -H * 0.8) s.s = 0;
        }
      }
      pop.position.copy(s.p);
      pop.rotation.set(s.r.x, s.r.y, s.f);
      pop.scale.setScalar(s.s);
      pop.updateMatrix();
      confetti.setMatrixAt(i, pop.matrix);
    }
    confetti.instanceMatrix.needsUpdate = true;

    // boa
    if (d) beweegBoa(nu, Math.min(d, 0.033));
    veerMat.uniforms.uTijd.value = tijd;
    veerMat.uniforms.uKlap.value = klap;

    // granaat
    const slop = bedrijf.slop;
    const gx = staand ? 0 : B * 0.2;
    const gy = staand ? -H * 0.03 : -0.3;
    granaat.visible = slop > 0.01 && granaatFase !== 'boem';
    if (granaat.visible) {
      const s = (staand ? 0.66 : 1.02) * slop;
      const lont = granaatFase === 'lont';
      const tril = lont ? 0.07 : 0;
      granaat.position.set(gx + rnd(-tril, tril), gy + (1 - slop) * -5 + Math.sin(tijd * 1.4) * 0.08, 0.2);
      granaat.scale.setScalar(s * (1 + klap * 0.035 + (lont ? 0.14 + Math.sin(nu / 35) * 0.05 : 0)));
      granaat.rotation.z = Math.sin(tijd * 0.9) * 0.07;
      bol.rotation.y += d * (lont ? 14 : 0.7 + klap * 1.6);
      if (!pinVast && !lont) pinTrek.multiplyScalar(Math.exp(-9 * dt));
      if (lont) pinTrek.x -= dt * 22;
      pin.position.set(pinThuis.x + pinTrek.x / s, pinThuis.y + pinTrek.y / s, 0);
      pin.rotation.z = clamp(pinTrek.y * 0.3, -0.6, 0.6) + Math.sin(tijd * 2.6) * 0.05;
      pinScherm.set(-0.78, 0, 0);
      pin.localToWorld(pinScherm);
      pinScherm.project(camera);
    }
    bij.pin?.(granaat.visible && granaatFase === 'scherp' && slop > 0.8, pinScherm);

    // papier en duo
    const naBoem = granaatFase === 'boem' ? (nu - boemTijd) / 1000 : 0;
    const stormt = granaatFase === 'boem' && slop > 0.01;
    papier.visible = stormt;
    if (stormt) {
      const wx = wijzer.x * B * 0.5;
      const wy = wijzer.y * H * 0.5;
      for (let i = 0; i < VELLEN; i += 1) {
        const v = vellen[i];
        if (d) {
          v.v.multiplyScalar(Math.exp(-(naBoem < 1.2 ? 1.9 : 1.2) * d));
          v.v.y -= 1.15 * d;
          v.v.x += Math.sin(tijd * 1.6 + v.f) * 1.6 * d;
          if (klap > 0.8 && maat.speelt) v.v.y += 0.22;
          const dx = v.p.x - wx;
          const dy = v.p.y - wy;
          const q = dx * dx + dy * dy;
          if (q < 4 && naBoem > 1) {
            const kr = ((4 - q) * (6 + wijzer.snelheid * 30) * d) / (Math.sqrt(q) + 0.2);
            v.v.x += dx * kr;
            v.v.y += dy * kr;
          }
          v.p.addScaledVector(v.v, d);
          v.p.z = clamp(v.p.z, -6, 5.5);
          v.r.addScaledVector(v.w, d * (0.3 + Math.min(2, v.v.length() * 0.25)));
          if (naBoem > 1.5 && v.p.y < -H * 0.8) {
            v.p.set(rnd(-B, B) * 0.7, H * rnd(0.75, 1.1), rnd(-6, 4));
            v.v.set(0, -0.5, 0);
          }
        }
        // Vooraan blijft het midden vrij voor de songtekst.
        pop.position.copy(v.p);
        pop.rotation.set(v.r.x, v.r.y, v.r.z);
        pop.scale.setScalar(v.s * 0.8 * slop);
        pop.updateMatrix();
        papier.setMatrixAt(i, pop.matrix);
      }
      papier.instanceMatrix.needsUpdate = true;
    }
    const wil = stormt && naBoem > 0.25 && slop > 0.6 ? 1 : 0;
    duoVaart += ((wil - duoOp) * 90 - duoVaart * 9) * Math.min(d, 0.03);
    duoOp += duoVaart * Math.min(d, 0.03);
    [[directeur, -1, 0], [ster, 1, 1]].forEach(([s, kant, om]) => {
      s.visible = s.userData.klaar && duoOp > 0.01;
      if (!s.visible) return;
      const hop = (maat.tel + om) % 2 === 0 ? Math.sin(Math.PI * maat.fase) * (maat.speelt ? 0.3 : 0.1) : 0;
      s.position.set(kant * (staand ? B * 0.27 : B * 0.345), -H * 0.5 + s.scale.y * 0.47 - (1 - duoOp) * H + (stil || rustig ? 0 : hop), -0.6);
      s.rotation.z = kant * (0.03 + hop * 0.12);
      s.material.uniforms.uTijd.value = tijd + om * 2;
      s.material.uniforms.uKlap.value = klap;
    });

    renderer.render(scene, camera);

    // Haperende computer: minder pixels in plaats van minder feest.
    if (dt < 0.2 && nu - gemeten > 60) {
      traag = lerp(traag, dt, 0.03);
      if (traag > 0.024 && dpr > 0.8 && nu > 6000) {
        dpr = Math.max(0.8, dpr * 0.82);
        renderer.setPixelRatio(dpr);
        maten();
        traag = 0.016;
        gemeten = nu + 1500;
      }
    }
  }

  return {
    teken,
    opTel,
    raak,
    knal: (sx, sy, n, kracht) => knal(sx * B * 0.5, sy * H * 0.5, n, kracht),
    open: () => { doekOpen = performance.now(); },
    granaat: {
      pak: () => { pinVast = granaatFase === 'scherp'; },
      trek: (dx, dy) => {
        if (pinVast) pinTrek.set((dx / window.innerHeight) * H, (-dy / window.innerHeight) * H);
        return pinTrek.length();
      },
      los: () => { pinVast = false; },
      lont: () => {
        pinVast = false;
        if (granaatFase === 'scherp') granaatFase = 'lont';
      },
      boem,
      opnieuw,
      get fase() { return granaatFase; },
    },
  };
}
