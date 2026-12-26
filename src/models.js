import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const V = (x, y) => new THREE.Vector2(x, y);
const mat = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
// Deterministic so a cup looks the same on every render.
const rng = (s = 7) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

export function studio(renderer, scene) {
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.92;
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  pm.dispose();
  const key = new THREE.DirectionalLight('#fff0d8', 1.9); key.position.set(3, 5, 4);
  const rim = new THREE.DirectionalLight('#ff9a3d', 1.8); rim.position.set(-4, 2, -3);
  scene.add(key, rim);
}

// Marbled vertical gradient: `layers` = [[height 0..1, colour], ...] from bottom to top.
export function liquidTexture(layers, swirl = 0.05) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  for (let i = 0; i < 256; i++) {
    const a = (i / 256) * Math.PI * 2, off = (Math.sin(a * 3) + Math.sin(a * 7 + 1) * 0.6 + Math.sin(a * 13 + 2) * 0.35) * swirl;
    const g = x.createLinearGradient(0, 256, 0, 0);
    layers.forEach(([h, col]) => g.addColorStop(h === 0 || h === 1 ? h : THREE.MathUtils.clamp(h + off, 0.01, 0.99), col));
    x.fillStyle = g; x.fillRect(i, 0, 1, 256);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function badge(tex, rTop, rBot, h, y) {
  const arc = 1.25, m = new THREE.MeshPhysicalMaterial({ map: tex, transparent: true, roughness: 0.5, side: THREE.FrontSide, depthWrite: false });
  const b = mesh(new THREE.CylinderGeometry(rTop, rBot, h, 40, 1, true, -arc / 2, arc), m, 0, y, 0);
  b.renderOrder = 5; return b;
}

function creamSwirl(color = '#fff6e6', r = 0.78) {
  const g = new THREE.Group(), m = mat(color, { roughness: 0.45, sheen: 0.4 });
  for (let i = 0; i < 4; i++) {
    const rr = r * (1 - i * 0.24), t = mesh(new THREE.TorusGeometry(rr * 0.6, rr * 0.4, 18, 40), m, 0, i * 0.24, 0);
    t.rotation.set(Math.PI / 2 + 0.08, 0, i); g.add(t);
  }
  g.add(mesh(new THREE.ConeGeometry(0.15, 0.36, 20), m, 0.02, 1.0, 0));
  return g;
}

function drizzle(color, r = 0.6) {
  const pts = []; for (let i = 0; i <= 90; i++) { const k = i / 90, a = k * Math.PI * 7, q = r * (1 - k * 0.86); pts.push(new THREE.Vector3(Math.cos(a) * q, 0.24 + k * 0.72 + Math.sin(a * 3) * 0.02, Math.sin(a) * q)); }
  return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.032, 8), mat(color, { roughness: 0.15, clearcoat: 1 }));
}

function sprinkle(color, n, r, y0, y1, size = 0.05) {
  const im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(size), mat(color), n), m = new THREE.Matrix4(), R = rng(n), e = new THREE.Euler();
  for (let i = 0; i < n; i++) {
    const k = R(), a = R() * 6.28, q = r * (1 - k * 0.75);
    m.makeRotationFromEuler(e.set(R() * 6, R() * 6, 0)).setPosition(Math.cos(a) * q, y0 + (y1 - y0) * k, Math.sin(a) * q); im.setMatrixAt(i, m);
  }
  return im;
}

// Takeaway cup. Parts are exposed in userData so the scroll story can pull them apart.
export function coldCup({ layers, swirl, ice = 0, cream, sauce, crumbs, fruit, dome = true, badgeTex }) {
  const g = new THREE.Group(), p = (g.userData = {}), H = 2.5, top = 0.95, bot = 0.66;
  const at = (y) => bot + (top - bot) * (y / H);
  const plastic = { color: '#ffffff', transparent: true, opacity: 0.16, roughness: 0.04, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 2 };
  p.glass = new THREE.Group();
  const wall = mesh(new THREE.LatheGeometry([V(0, 0), V(bot, 0), V(bot + 0.02, 0.05), V(at(H * 0.8), H * 0.8), V(at(H * 0.82) + 0.03, H * 0.83), V(top, H)], 64), new THREE.MeshPhysicalMaterial(plastic)); wall.renderOrder = 3;
  p.glass.add(wall, mesh(new THREE.TorusGeometry(top, 0.045, 14, 64).rotateX(Math.PI / 2), new THREE.MeshPhysicalMaterial({ ...plastic, opacity: 0.45 }), 0, H, 0));
  if (badgeTex) p.glass.add(badge(badgeTex, at(1.78) + 0.012, at(0.62) + 0.012, 1.16, 1.2));
  const full = 2.18;
  p.liquid = mesh(new THREE.LatheGeometry([V(0, 0.05), V(bot - 0.05, 0.05), V(at(full) - 0.05, full), V(at(full) - 0.12, full + 0.02), V(0, full + 0.02)], 64), mat('#fff', { map: liquidTexture(layers, swirl), roughness: 0.3, clearcoat: 0.6 }));
  // Lathe V runs per point, so remap it to real height for the gradient.
  const pos = p.liquid.geometry.attributes.position, uv = p.liquid.geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setY(i, Math.min(0.995, Math.max(0.005, pos.getY(i) / full)));
  p.ice = new THREE.Group();
  const R = rng(ice + 3), im = new THREE.MeshPhysicalMaterial({ color: '#fffaf0', transparent: true, opacity: 0.55, roughness: 0.08, clearcoat: 1, envMapIntensity: 1.6 });
  for (let i = 0; i < ice; i++) {
    const a = (i / ice) * 6.28 + R(), q = i % 3 ? 0.48 : 0.12, c = mesh(new RoundedBoxGeometry(0.42, 0.42, 0.42, 3, 0.07), im, Math.cos(a) * q, 2.2 + R() * 0.22, Math.sin(a) * q);
    c.rotation.set(R() * 3, R() * 3, R() * 3); p.ice.add(c);
  }
  p.cream = new THREE.Group();
  if (cream) {
    p.cream.position.y = 2.3; p.cream.add(creamSwirl(cream));
    if (sauce) p.cream.add(drizzle(sauce));
    if (crumbs) p.cream.add(sprinkle(crumbs, 60, 0.72, 0.2, 0.95));
  }
  if (fruit) for (let i = 0; i < 3; i++) {
    const s = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.07, 32), mat(fruit, { clearcoat: 0.6 }), Math.cos(i * 2.1) * 0.42, 2.38 + i * 0.06, Math.sin(i * 2.1) * 0.42);
    s.rotation.set(0.9, i, 0.4); p.ice.add(s);
  }
  p.lid = new THREE.Group();
  if (dome) {
    const d = mesh(new THREE.SphereGeometry(0.96, 48, 24, 0, 6.29, 0.2, 1.37), new THREE.MeshPhysicalMaterial({ ...plastic, opacity: 0.13 }), 0, H + 0.02, 0);
    d.scale.y = 1.12; d.renderOrder = 4;
    p.lid.add(d, mesh(new THREE.TorusGeometry(0.99, 0.05, 14, 64).rotateX(Math.PI / 2), new THREE.MeshPhysicalMaterial({ ...plastic, opacity: 0.5 }), 0, H + 0.05, 0));
  }
  p.straw = mesh(new THREE.CylinderGeometry(0.075, 0.075, 3.1, 20), mat('#f47b20', { roughness: 0.3, clearcoat: 0.5 }), 0.26, 2.75, -0.1); p.straw.rotation.z = -0.14;
  g.add(p.liquid, p.ice, p.cream, p.glass, p.lid, p.straw);
  return g;
}

export function hotCup({ layers, art = '#fff3dc', small, badgeTex, cream, crumbs }) {
  const g = new THREE.Group(), H = small ? 1.35 : 2, top = small ? 0.72 : 0.92, bot = small ? 0.52 : 0.64;
  g.add(mesh(new THREE.LatheGeometry([V(0, 0), V(bot, 0), V(top, H), V(top + 0.05, H + 0.02), V(top + 0.03, H + 0.07), V(top - 0.05, H), V(top - 0.09, H - 0.2)], 64), mat('#fff6e6', { roughness: 0.7, side: THREE.DoubleSide })));
  const r = (y) => bot + (top - bot) * (y / H);
  g.add(mesh(new THREE.CylinderGeometry(r(H * 0.2) + 0.006, r(0) + 0.006, H * 0.2, 64, 1, true), mat('#0e5a47'), 0, H * 0.1, 0));
  if (badgeTex) g.add(badge(badgeTex, r(H * 0.92) + 0.012, r(H * 0.32) + 0.012, H * 0.6, H * 0.61));
  const disc = (rad, col, y) => { const d = mesh(new THREE.CircleGeometry(rad, 48).rotateX(-Math.PI / 2), mat(col, { roughness: 0.35 }), 0, y, 0); g.add(d); return d; };
  disc(top - 0.06, layers, H - 0.1);
  if (cream) { const c = creamSwirl(cream, top * 0.8); c.position.y = H - 0.05; g.add(c); if (crumbs) { const s = sprinkle(crumbs, 40, top * 0.7, 0.2, 0.9); s.position.y = H - 0.05; g.add(s); } }
  else if (art) { // paw latte art
    const paw = (x, z, a, b) => { const d = disc(1, art, H - 0.092); d.scale.set(a, 1, b); d.position.x = x; d.position.z = z; };
    const k = top; paw(0, 0.2 * k, 0.32 * k, 0.26 * k); [[-0.42, -0.02], [-0.16, -0.24], [0.16, -0.24], [0.42, -0.02]].forEach(([x, z]) => paw(x * k, z * k, 0.12 * k, 0.15 * k));
  }
  return g;
}

export const bakery = {
  croissant() {
    const g = new THREE.Group();
    for (let i = 0; i < 11; i++) {
      const k = (i - 5) / 5, a = k * 1.45, s = 0.62 - Math.abs(k) ** 1.7 * 0.44;
      const b = mesh(new THREE.SphereGeometry(1, 32, 20), mat(i % 2 ? '#d9862f' : '#b9611a', { roughness: 0.38, clearcoat: 0.5 }), Math.sin(a) * 1.25, s * 0.8, Math.cos(a) * 1.1 - 0.7);
      b.scale.set(0.27, s * 0.95, s); b.rotation.y = a; g.add(b);
    }
    return g;
  },
  cheesecake() {
    const g = new THREE.Group(), sh = new THREE.Shape(); sh.moveTo(0, 0); sh.absarc(0, 0, 2.1, -0.42, 0.42); sh.lineTo(0, 0);
    const slab = (h, y, c, o) => g.add(mesh(new THREE.ExtrudeGeometry(sh, { depth: h, bevelSize: 0.03, bevelThickness: 0.03, curveSegments: 24 }).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2 + 0.5).translate(0, 0, -1.1), mat(c, o), 0, y, 0));
    slab(0.92, 0.05, '#ffe0a0'); slab(0.12, 1, '#5b260c', { roughness: 0.3, clearcoat: 0.7 }); slab(0.05, 0, '#a85f24'); return g;
  },
  cookie() {
    const g = new THREE.Group(), R = rng(5);
    [0, 1, 2].forEach((n) => {
      const c = new THREE.Group(), b = mesh(new THREE.SphereGeometry(1, 40, 20), mat('#c9812f', { roughness: 0.85 })); b.scale.set(1.12, 0.2, 1.12); c.add(b);
      for (let i = 0; i < 15; i++) { const a = R() * 6.28, q = Math.sqrt(R()) * 0.88; const ch = mesh(new RoundedBoxGeometry(0.2, 0.14, 0.2, 2, 0.04), mat('#3a1a0b', { roughness: 0.3 }), Math.cos(a) * q, 0.2 * Math.sqrt(1 - (q / 1.12) ** 2), Math.sin(a) * q); ch.rotation.y = a; c.add(ch); }
      c.position.set((n - 1) * 0.16, 0.2 + n * 0.37, (n % 2) * 0.12); c.rotation.y = n * 2; if (n === 2) c.rotation.z = 0.12; g.add(c);
    });
    return g;
  },
  brownie() {
    const g = new THREE.Group();
    [[0, 0.36, 0.1], [0.12, 1.08, 0.75]].forEach(([x, y, r]) => {
      const b = mesh(new RoundedBoxGeometry(1.7, 0.66, 1.7, 4, 0.09), mat('#4a210f', { roughness: 0.8 }), x, y, 0), t = mesh(new RoundedBoxGeometry(1.64, 0.1, 1.64, 4, 0.05), mat('#2b1007', { roughness: 0.2, clearcoat: 1 }), x, y + 0.33, 0); b.rotation.y = t.rotation.y = r; g.add(b, t);
    });
    const n = sprinkle('#b9cf6a', 26, 0.7, 1.46, 1.52, 0.07); g.add(n); return g;
  },
  panini() {
    const g = new THREE.Group();
    const bun = (y, c, h) => { const b = mesh(new THREE.CapsuleGeometry(0.62, 1.9, 12, 32).rotateZ(Math.PI / 2), mat(c, { roughness: 0.6 }), 0, y, 0); b.scale.y = h; g.add(b); };
    bun(0.3, '#d08a3c', 0.45); const f = (y, c, s) => { const m = mesh(new RoundedBoxGeometry(2.9 * s, 0.13, 1.36 * s, 3, 0.06), mat(c), 0, y, 0); g.add(m); };
    f(0.55, '#5fa044', 1); f(0.67, '#e2473a', 0.93); f(0.79, '#ffd466', 1); bun(1.02, '#c97a2c', 0.55);
    for (let i = -2; i < 3; i++) { const s = mesh(new RoundedBoxGeometry(0.09, 0.05, 1.0, 2, 0.02), mat('#7a3d10'), i * 0.45, 1.34, 0); s.rotation.y = 0.5; g.add(s); }
    return g;
  },
};

export function bean() {
  const g = new THREE.SphereGeometry(0.2, 20, 14); g.scale(1, 0.7, 0.72);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (p.getY(i) > 0.04) p.setY(i, p.getY(i) - Math.exp(-((z + Math.sin(p.getX(i) * 12) * 0.015) ** 2) / 0.0009) * 0.07); }
  g.computeVertexNormals(); return g;
}

// Ginger persian, the shop's real resident. Fur = instanced cones combed along the head surface.
export function cat(hairs = 2600) {
  const g = new THREE.Group(), u = (g.userData = {}), R = rng(11), orange = new THREE.Color('#ee8527'), pale = new THREE.Color('#ffd9a6'), dark = new THREE.Color('#cf6413');
  const skin = mat('#e07a1f', { roughness: 0.95 }), core = mesh(new THREE.SphereGeometry(1, 48, 32), skin); core.scale.set(1.12, 0.94, 0.86); g.add(core);
  const hair = new THREE.ConeGeometry(0.036, 0.36, 5).translate(0, 0.15, 0).rotateX(Math.PI / 2);
  const fur = new THREE.InstancedMesh(hair, new THREE.MeshStandardMaterial({ roughness: 0.9 }), hairs), o = new THREE.Object3D(), n = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < hairs; i++) {
    const y = 1 - (2 * (i + 0.5)) / hairs, r = Math.sqrt(1 - y * y), a = i * 2.39996; n.set(Math.cos(a) * r, y, Math.sin(a) * r);
    const face = n.z > 0.62 && Math.abs(n.x) < 0.66 && y < 0.34 && y > -0.62;
    o.position.set(n.x * 1.1, n.y * 0.92, n.z * 0.84);
    o.lookAt(o.position.x + n.x + Math.sign(n.x) * 0.35, o.position.y + n.y - 0.75, o.position.z + n.z * 0.9);
    o.scale.setScalar(face ? 0.3 + R() * 0.12 : (0.8 + R() * 0.5) * (Math.abs(n.x) > 0.6 && y < 0.2 ? 1.5 : 1)); o.updateMatrix(); fur.setMatrixAt(i, o.matrix);
    c.copy(orange).lerp(pale, THREE.MathUtils.clamp(-y * 0.9 + (face ? 0.35 : 0), 0, 0.95)).lerp(dark, y > 0.5 && Math.abs(Math.sin(n.x * 9)) > 0.75 ? 0.7 : R() * 0.2); fur.setColorAt(i, c);
  }
  g.add(fur);
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.34, 0.66, 20), skin, s * 0.68, 0.93, 0); ear.scale.z = 0.5; ear.rotation.z = -s * 0.32;
    const inner = mesh(new THREE.ConeGeometry(0.22, 0.46, 20), mat('#ffb79a'), s * 0.67, 0.9, 0.1); inner.scale.z = 0.4; inner.rotation.z = -s * 0.32; g.add(ear, inner);
    const eye = new THREE.Group(); eye.position.set(s * 0.4, 0.08, 0.74);
    const ball = mesh(new THREE.SphereGeometry(0.24, 32, 24), mat('#ffb42e', { roughness: 0.05, clearcoat: 1 })), pupil = mesh(new THREE.SphereGeometry(0.13, 24, 16), mat('#08140f', { roughness: 0.02, clearcoat: 1 }), 0, 0, 0.15);
    const look = new THREE.Group(); look.add(ball, pupil);
    const lid = mesh(new THREE.SphereGeometry(0.262, 32, 16, 0, 6.29, 0, 1.35), skin); lid.rotation.set(0.82, 0, s * 0.22);
    eye.add(look, lid); g.add(eye); (u.eyes ||= []).push(look); (u.lids ||= []).push(lid);
    const muzzle = mesh(new THREE.SphereGeometry(0.27, 28, 20), mat('#fff0d6', { roughness: 0.95 }), s * 0.19, -0.36, 0.84); muzzle.scale.set(1, 0.72, 0.7); g.add(muzzle);
    for (let i = -1; i < 2; i++) { const w = mesh(new THREE.CylinderGeometry(0.004, 0.011, 1, 5).translate(0, 0.5, 0), mat('#fff8ea'), s * 0.33, -0.34, 1); w.rotation.set(0.35, 0, -s * (1.62 + i * 0.16)); g.add(w); }
  }
  const nose = mesh(new THREE.SphereGeometry(0.1, 20, 14), mat('#d94b5f', { roughness: 0.3, clearcoat: 0.6 }), 0, -0.15, 0.99); nose.scale.set(1.15, 0.75, 0.6); g.add(nose);
  return g;
}

export const beanMat = () => mat('#5a2c12', { roughness: 0.35, clearcoat: 0.4 });

const cold = (layers, o) => ({ make: (t) => coldCup({ layers, ice: 7, badgeTex: t, ...o }) });
const hot = (layers, o) => ({ make: (t) => hotCup({ layers, badgeTex: t, ...o }) });
const cake = (k) => ({ make: bakery[k], bake: true });
export const RECIPES = {
  espresso: hot('#3b1a0a', { small: true, art: null }),
  cappuccino: hot('#a86431'),
  latte: hot('#c98a52'),
  chocolat: hot('#4a210f', { cream: '#fff6e6', crumbs: '#4a210f' }),
  'iced-latte': cold([[0, '#f6e3c4'], [0.35, '#ecc896'], [0.62, '#a9642c'], [1, '#6b3413']], { swirl: 0.09 }),
  'iced-caramel': cold([[0, '#b85f12'], [0.12, '#e9b66e'], [0.5, '#e2b079'], [1, '#9b5a28']], { swirl: 0.08, ice: 3, cream: '#fff3dc', sauce: '#b3580c' }),
  'iced-americano': cold([[0, '#2a1006'], [0.6, '#4a1f0c'], [1, '#8a4a1e']]),
  'iced-mocha': cold([[0, '#2b1007'], [0.2, '#6b3a1e'], [0.6, '#a87449'], [1, '#5b2c12']], { swirl: 0.1, ice: 3, cream: '#fff6e6', sauce: '#32130a' }),
  matcha: hot('#8fb03e', { art: '#f4f6d8' }),
  'iced-matcha': cold([[0, '#fbf3df'], [0.38, '#eef0cc'], [0.6, '#9dbb48'], [1, '#6f9427']], { swirl: 0.09 }),
  'matcha-fraise': cold([[0, '#e2476b'], [0.22, '#f39bb0'], [0.45, '#fdeee2'], [0.66, '#a9c255'], [1, '#6f9427']], { swirl: 0.07 }),
  'frappe-pistache': cold([[0, '#aebf6a'], [0.4, '#cfd79a'], [1, '#dfe3b4']], { swirl: 0.12, ice: 0, cream: '#f8f7e0', sauce: '#8aa53a', crumbs: '#7f9a34' }),
  'frappe-caramel': cold([[0, '#a85312'], [0.15, '#dba567'], [1, '#e9c597']], { swirl: 0.12, ice: 0, cream: '#fff3dc', sauce: '#a84f0a', crumbs: '#d9953f' }),
  'frappe-fraise': cold([[0, '#c8284f'], [0.2, '#ef7f9b'], [0.6, '#f7adbd'], [1, '#f59bb0']], { swirl: 0.13, ice: 0, cream: '#fff6ee', sauce: '#c8284f', crumbs: '#e2b070' }),
  mangue: cold([[0, '#f47b00'], [0.6, '#ffa61a'], [1, '#ffc23d']], { ice: 5 }),
  citronnade: cold([[0, '#e9e36a'], [0.6, '#f5f0a0'], [1, '#fbf8cf']], { ice: 5, fruit: '#ffe14a' }),
  mojito: cold([[0, '#8fcf8a'], [0.5, '#c9ecbf'], [1, '#e9f8dd']], { ice: 6, fruit: '#7cc04b' }),
  croissant: cake('croissant'), cheesecake: cake('cheesecake'), cookie: cake('cookie'), brownie: cake('brownie'), panini: cake('panini'),
};
