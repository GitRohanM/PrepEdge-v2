import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { WebGLPathTracer, PhysicalCamera } from 'three-gpu-pathtracer';
import opentype from 'opentype.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BASE = {
  room: '#1238d6', table: '#1a45ea', fabric: '#0f2fbd', letter: '#f4f2ec', foam: '#ffc60a', steel: '#e9edf2', paper: '#f7f6f1', rubber: '#0b1024',
};
const mat = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.75, metalness: 0, ...o });
const add = (g, geo, m, p = [0, 0, 0], r = [0, 0, 0]) => { const o = new THREE.Mesh(geo, m); o.position.set(...p); o.rotation.set(...r); g.add(o); return o; };

// A line through points with round corners, for bent tube.
function bent(points, radius, closed = false) {
  const path = new THREE.CurvePath(), n = points.length;
  const at = i => points[(i + n) % n];
  const cut = (i, j) => { const a = at(i), b = at(j), d = a.distanceTo(b); return a.clone().lerp(b, Math.min(radius, d / 2.05) / d); };
  let from = closed ? cut(0, 1) : at(0);
  for (let i = 1; i < (closed ? n + 1 : n - 1); i++) {
    const s = cut(i, i - 1), e = cut(i, i + 1);
    path.add(new THREE.LineCurve3(from, s)); path.add(new THREE.QuadraticBezierCurve3(s, at(i).clone(), e)); from = e;
  }
  if (!closed) path.add(new THREE.LineCurve3(from, at(n - 1)));
  return path;
}

function cushion(w, h, d, puff) {
  const g = new RoundedBoxGeometry(w, h, d, 10, Math.min(h, d, w) * 0.48), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / (w / 2), z = p.getZ(i) / (d / 2), y = p.getY(i);
    const k = Math.max(0, 1 - x * x) * Math.max(0, 1 - z * z);
    p.setY(i, y + Math.sign(y) * puff * Math.sqrt(k));
  }
  g.computeVertexNormals(); return g;
}

function chair(steel, fabric) {
  const g = new THREE.Group(), w = 0.235, r = 0.0125;
  // One continuous bent tube: back, seat, front legs and floor runners.
  const side = s => [V(-0.24, 0.86, s * w), V(-0.2, 0.455, s * w), V(0.25, 0.47, s * w), V(0.27, r, s * w), V(-0.22, r, s * w)];
  const L = side(-1), R = side(1).reverse();
  add(g, new THREE.TubeGeometry(bent([...L, ...R], 0.075, true), 700, r, 20, true), steel);
  add(g, cushion(0.45, 0.06, 0.43, 0.016), fabric, [0.02, 0.5, 0], [0, 0, 0.03]);
  add(g, cushion(0.29, 0.05, 0.42, 0.013), fabric, [-0.205, 0.715, 0], [0, 0, -Math.PI / 2 + 0.1]);
  return g;
}

function foamGeometry(radius, length) {
  const g = new THREE.IcosahedronGeometry(1, 48), p = g.attributes.position, v = new THREE.Vector3();
  const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), a = f(x - i), b = f(y - j), c = f(z - k), m = (s, t, q) => s + (t - s) * q;
    return m(m(m(hash(i, j, k), hash(i + 1, j, k), a), m(hash(i, j + 1, k), hash(i + 1, j + 1, k), a), b), m(m(hash(i, j, k + 1), hash(i + 1, j, k + 1), a), m(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), a), b), c); };
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const n = noise(v.x * 34, v.y * 34, v.z * 34) * 0.6 + noise(v.x * 70, v.y * 70, v.z * 70) * 0.4;
    const k = radius * (1 - 0.05 * n), y = v.y * k + Math.sign(v.y) * Math.min(1, Math.abs(v.y) * 3) * (length / 2 - radius);
    p.setXYZ(i, v.x * k, y, v.z * k);
  }
  g.computeVertexNormals(); return g;
}

function microphone(steel, black, foam) {
  const g = new THREE.Group();
  const lathe = pts => new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), 96);
  add(g, lathe([[0.0001, 0], [0.083, 0], [0.086, 0.003], [0.086, 0.014], [0.082, 0.019], [0.02, 0.024], [0.015, 0.03], [0.0001, 0.03]]), black);
  const neck = bent([V(0, 0.02, 0), V(0, 0.17, 0), V(-0.055, 0.262, 0)], 0.075);
  add(g, new THREE.TubeGeometry(neck, 160, 0.0068, 18), steel);
  const head = new THREE.Group(); head.position.set(-0.088, 0.317, 0); head.rotation.z = 0.545; g.add(head);
  add(head, new THREE.CylinderGeometry(0.019, 0.015, 0.075, 48), black, [0, -0.098, 0]);
  add(head, new THREE.TorusGeometry(0.0192, 0.0022, 12, 48), steel, [0, -0.066, 0], [Math.PI / 2, 0, 0]);
  add(head, foamGeometry(0.057, 0.158), foam);
  return g;
}

function tumbler(glass, water) {
  const g = new THREE.Group();
  const l = pts => new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(...q)), 96);
  add(g, l([[0.0001, 0], [0.031, 0], [0.034, 0.004], [0.038, 0.112], [0.0372, 0.1135], [0.0364, 0.112], [0.0322, 0.011], [0.0001, 0.009]]), glass);
  add(g, l([[0.0001, 0.0095], [0.0318, 0.0112], [0.0346, 0.071], [0.0001, 0.071]]), water);
  return g;
}

function letters(font, lines, size, m, tracking = -0.012) {
  const g = new THREE.Group();
  lines.forEach((text, row) => {
    const line = new THREE.Group(); let x = 0, prev = null;
    for (const ch of text) {
      const glyph = font.charToGlyph(ch);
      if (prev) x += (font.getKerningValue(prev, glyph) / font.unitsPerEm) * size; prev = glyph;
      if (ch !== ' ') {
        const path = new THREE.ShapePath();
        for (const c of glyph.getPath(0, 0, size).commands) {
          if (c.type === 'M') path.moveTo(c.x, -c.y); if (c.type === 'L') path.lineTo(c.x, -c.y);
          if (c.type === 'Q') path.quadraticCurveTo(c.x1, -c.y1, c.x, -c.y); if (c.type === 'C') path.bezierCurveTo(c.x1, -c.y1, c.x2, -c.y2, c.x, -c.y);
        }
        const shapes = path.toShapes(false);
        add(line, new THREE.ExtrudeGeometry(shapes, { depth: 0.13, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 3, curveSegments: 20 }), m, [x, 0, 0]);
      }
      x += (glyph.advanceWidth / font.unitsPerEm) * size + tracking * size;
    }
    const b = new THREE.Box3().setFromObject(line); line.position.set(-(b.min.x + b.max.x) / 2, -row * size * 0.83, 0); g.add(line);
  });
  return g;
}

export function room(font, o = {}) {
  const scene = new THREE.Scene(); const C = { ...BASE, ...o.colors };
  const wall = mat(C.room, { roughness: 0.92, side: THREE.DoubleSide }), tableM = mat(C.table, { roughness: 0.32, clearcoat: 0.35, clearcoatRoughness: 0.25 });
  const steel = mat(C.steel, { metalness: 1, roughness: 0.13 }), black = mat(C.rubber, { roughness: 0.38 });
  const fabric = mat(C.fabric, { roughness: 1, sheen: 1, sheenColor: new THREE.Color(C.fabric).lerp(new THREE.Color('#ffffff'), 0.4), sheenRoughness: 0.5 });
  const foam = mat(C.foam, { roughness: 1, sheen: 0.6, sheenColor: new THREE.Color('#fff0a8'), sheenRoughness: 0.6 });
  const glass = mat('#ffffff', { roughness: 0, transmission: 1, ior: 1.5, thickness: 0.002 }), water = mat('#eef6ff', { roughness: 0, transmission: 1, ior: 1.33 });

  add(scene, new RoundedBoxGeometry(11, 5.4, 11.6, 14, 0.75), wall, [0, 2.7, 3.4]);

  const top = new THREE.Shape(), w = 0.68, d = 0.4, r = 0.13;
  top.moveTo(-w + r, -d); top.lineTo(w - r, -d); top.absarc(w - r, -d + r, r, -Math.PI / 2, 0); top.lineTo(w, d - r); top.absarc(w - r, d - r, r, 0, Math.PI / 2);
  top.lineTo(-w + r, d); top.absarc(-w + r, d - r, r, Math.PI / 2, Math.PI); top.lineTo(-w, -d + r); top.absarc(-w + r, -d + r, r, Math.PI, Math.PI * 1.5);
  const slab = new THREE.ExtrudeGeometry(top, { depth: 0.034, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 5, curveSegments: 28 });
  add(scene, slab, tableM, [0, 0.694, 0], [-Math.PI / 2, 0, 0]);
  for (const x of [-0.36, 0.36]) add(scene, new THREE.CylinderGeometry(0.105, 0.105, 0.694, 96), tableM, [x, 0.347, 0]);
  const T = 0.735;

  const you = chair(steel, fabric); you.position.set(-1.06, 0, 0); you.visible = o.you !== false; if (o.you !== false) scene.add(you);
  const them = chair(steel, fabric); them.position.set(1.06, 0, 0); them.rotation.y = Math.PI; scene.add(them);

  const mic = microphone(steel, black, foam); mic.position.set(-0.13, T, 0.14); mic.rotation.y = -0.18; scene.add(mic);
  const cup = tumbler(glass, water); cup.position.set(-0.36, T, -0.2); scene.add(cup);
  const paper = mat(C.paper, { roughness: 0.9 });
  add(scene, new THREE.BoxGeometry(0.21, 0.002, 0.297), paper, [0.38, T + 0.001, 0.02], [0, 0.06, 0]);
  add(scene, new THREE.BoxGeometry(0.21, 0.002, 0.297), paper, [0.385, T + 0.0032, 0.015], [0, -0.03, 0]);
  add(scene, new THREE.CylinderGeometry(0.0038, 0.0038, 0.17, 6), black, [0.35, T + 0.0082, 0.02], [Math.PI / 2, 0, 0.35]);

  if (o.lines) { const t = letters(font, o.lines, o.size || 0.98, mat(C.letter, { roughness: 0.6 })); t.position.set(o.textX || 0, o.textY || 1.8, -2.27); scene.add(t); }

  const area = (color, power, w2, h2, p, look) => { const l = new THREE.RectAreaLight(color, power, w2, h2); l.position.set(...p); l.lookAt(...look); scene.add(l); return l; };
  // A sun-like key from the upper left, a big soft ceiling, and a cool fill near the camera.
  area('#ffe9cf', o.key ?? 260, 0.75, 0.75, [-4.3, 4.75, 5.2], [0.2, 0.9, -0.6]);
  area('#ffffff', o.top ?? 9, 5, 3, [0, 5.3, 2.4], [0, 0, 1.6]);
  area('#dbe6ff', o.fill ?? 2.5, 5, 2.4, [2.6, 3.4, 8.6], [0, 1, 0]);
  scene.environment = null; scene.background = new THREE.Color(0x000000);
  return scene;
}

let renderer, tracer, camera, canvas;
export async function init(width, height, fontUrl) {
  canvas = document.createElement('canvas'); document.body.appendChild(canvas);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  tracer = new WebGLPathTracer(renderer);
  Object.assign(tracer, { bounces: 6, transmissiveBounces: 8, filterGlossyFactor: 0.4, renderDelay: 0, fadeDuration: 0, minSamples: 1, dynamicLowRes: false, rasterizeScene: false, multipleImportanceSampling: true });
  tracer.tiles.set(2, 2);
  camera = new PhysicalCamera(28.8, width / height, 0.05, 60);
  const buf = await (await fetch(fontUrl)).arrayBuffer();
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
  window.__font = opentype.parse(buf);
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
}
export function look({ pos, target, fov = 28.8, focus, fStop = 0, exposure = 1 }) {
  camera.position.set(...pos); camera.lookAt(...target); camera.fov = fov;
  camera.focusDistance = focus || camera.position.distanceTo(V(...target)); camera.fStop = fStop || 1e5;
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(); renderer.toneMappingExposure = exposure;
}
export function load(options) { const s = room(window.__font, options); s.updateMatrixWorld(true); window.__scene = s; tracer.setScene(s, camera); }
export async function render(samples, limit = 40000) {
  tracer.updateCamera(); tracer.reset(); const start = performance.now(); let first = 0;
  while (tracer.samples < samples && performance.now() - start < limit) {
    tracer.renderSample(); if (!first && tracer.samples >= 1) first = Math.round(performance.now() - start);
    renderer.getContext().finish(); await new Promise(r => setTimeout(r, tracer.samples < 1 ? 30 : 0));
  }
  return { samples: Math.round(tracer.samples), ms: Math.round(performance.now() - start), first };
}
export const png = () => canvas.toDataURL('image/png');
export { THREE, camera };
