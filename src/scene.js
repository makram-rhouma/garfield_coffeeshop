import * as THREE from 'three';
import { studio, coldCup, liquidTexture, cat as makeCat, bean, beanMat } from './models.js';

export async function startScene(canvas, stage, { onCat, calm }) {
  const small = matchMedia('(max-width: 760px)').matches;
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.1, 60); studio(R, scene);
  const badge = await new THREE.TextureLoader().loadAsync('/img/badge.webp'); badge.colorSpace = THREE.SRGBColorSpace; badge.anisotropy = 8;

  const cup = new THREE.Group(), model = coldCup({ layers: [[0, '#a85312'], [0.14, '#e9b66e'], [0.5, '#e2b079'], [1, '#8a4a1e']], swirl: 0.09, ice: 5, cream: '#fff3dc', sauce: '#b3580c', crumbs: '#d9953f', badgeTex: badge }), part = model.userData;
  model.position.y = -2.1; cup.add(model); scene.add(cup);
  const coffeeTex = part.liquid.material.map, matchaTex = liquidTexture([[0, '#fbf3df'], [0.38, '#eef0cc'], [0.6, '#9dbb48'], [1, '#6f9427']], 0.09);
  const home = Object.fromEntries(Object.entries(part).map(([k, o]) => [k, o.position.y]));

  const cat = makeCat(small ? 1700 : 3200), boss = new THREE.Group(); boss.add(cat); scene.add(boss);
  const pawMat = new THREE.MeshStandardMaterial({ color: '#ee8a2f', roughness: 0.95 });
  const paws = [-1, 1].map((s) => {
    const p = new THREE.Group(); [[0, 0, 0, 0.3, 0.22, 0.34], [-0.17, 0.02, 0.24, 0.11, 0.13, 0.14], [0, 0.04, 0.28, 0.11, 0.13, 0.14], [0.17, 0.02, 0.24, 0.11, 0.13, 0.14]].forEach(([x, y, z, a, b, c]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), pawMat); m.position.set(x, y, z); m.scale.set(a, b, c); p.add(m); });
    p.position.set(s * 0.72, -0.78, 0.95); boss.add(p); return p;
  });

  const N = small ? 24 : 44, beans = new THREE.InstancedMesh(bean(), beanMat(), N), seeds = Array.from({ length: N }, () => { const a = Math.random(), k = Math.random(), far = a > 0.75; // keep near beans off the text columns
    return { x: far ? k * 2 - 1 : a < (small ? 0 : 0.35) ? k * 0.24 - 0.12 : (a < 0.55 ? -1 : 1) * (0.88 + k * 0.2), y: Math.random(), z: far ? -8 - k * 3 : Math.random() * -4 + 1.2, s: 0.6 + Math.random() * 0.9, r: Math.random() * 6, v: 0.5 + Math.random() }; });
  beans.frustumCulled = false; scene.add(beans);

  let hw = 1, hh = 1, wide = true;
  const D = 9.6, resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    hh = Math.tan((cam.fov * Math.PI) / 360) * D; hw = hh * cam.aspect; wide = cam.aspect > 1;
  };
  new ResizeObserver(resize).observe(canvas); resize();

  const ptr = { x: 0, y: 0, sx: 0, sy: 0 }; let rtl = 1, spin = 0, happy = 0, visible = true, s = 0, t = 0, last = 0;
  addEventListener('pointermove', (e) => { ptr.x = (e.clientX / innerWidth) * 2 - 1; ptr.y = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
  if (small && !calm) addEventListener('deviceorientation', (e) => { if (e.gamma != null) { ptr.x = THREE.MathUtils.clamp(e.gamma / 30, -1, 1); ptr.y = THREE.MathUtils.clamp((e.beta - 45) / 30, -1, 1); } });
  const ray = new THREE.Raycaster(), hit = (e) => { const b = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), cam); return ray.intersectObject(cat.children[0]).length ? 'cat' : ray.intersectObject(part.liquid).length ? 'cup' : null; };
  stage.addEventListener('click', (e) => { if (e.target.closest('a,button')) return; const h = hit(e); if (h === 'cat') { happy = 1.6; onCat(e); } else if (h === 'cup') spin += Math.PI * 2; });

  // On phones the cat sits on the headline, wherever that lands on this screen.
  const h1 = stage.querySelector('h1'), sit = (s) => { const b = stage.getBoundingClientRect().top, h = canvas.clientHeight; return ((h - (h1.getBoundingClientRect().top - b)) / h) * 2 * hh + 0.8 * s; };
  // Poses for scroll steps 0..3: [cup x, cup y, cup scale, tilt, boss x, boss y, boss scale]. x in half-widths, boss y above the bottom edge.
  const poses = () => wide
    ? [[0.46, 0, 1, -0.12, 0.8, 0.72, 0.72], [-0.44, 0.05, 0.86, 0.1, -1.6, -1, 0.7], [0.44, 0, 1, -0.1, 1.7, -1, 0.7], [1.75, 0, 0.9, -0.5, 0.44, 1.75, 1.75]]
    : [[0.5, 0.95, 0.58, -0.1, -0.5, sit(0.4), 0.4], [0, 0.75, 0.6, 0.06, -2, -1, 0.5], [0, 0.72, 0.74, -0.08, 2, -1, 0.5], [2.6, 0.6, 0.7, -0.5, 0, 2.75, 1.0]];
  const ease = (x) => x * x * (3 - 2 * x), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();

  function frame(now) {
    const dtm = Math.min((now - last) / 1000 || 0, 0.05); last = now; if (!calm) t += dtm;
    const box = stage.getBoundingClientRect(), goal = THREE.MathUtils.clamp(-box.top / Math.max(1, box.height - innerHeight), 0, 1) * 3;
    s += (goal - s) * (calm ? 1 : 1 - Math.exp(-dtm * 7));
    const P = poses(), i = Math.min(2, s | 0), k = ease(THREE.MathUtils.clamp((s - i - 0.12) / 0.76, 0, 1)), pose = P[i].map((a, j) => a + (P[i + 1][j] - a) * k);
    ptr.sx += (ptr.x - ptr.sx) * 0.07; ptr.sy += (ptr.y - ptr.sy) * 0.07;
    cam.position.set(ptr.sx * 0.45, 0.25 - ptr.sy * 0.3, D); cam.lookAt(0, 0, 0);

    cup.position.set(pose[0] * hw * rtl, pose[1] + Math.sin(t * 1.1) * 0.06, 0); cup.scale.setScalar(pose[2]);
    cup.rotation.z = pose[3] * rtl + Math.sin(t * 0.8) * 0.02; cup.rotation.x = 0.1 + ptr.sy * 0.06;
    spin *= Math.exp(-dtm * 2.6);
    const turn = ease(THREE.MathUtils.clamp(s - 1, 0, 1)); // one full turn hides the coffee -> matcha swap
    model.rotation.y = ptr.sx * 0.35 + Math.sin(t * 0.5) * 0.12 + turn * Math.PI * 2 + spin;
    part.liquid.material.map = s > 1.5 ? matchaTex : coffeeTex;
    const x = Math.max(0, 1 - Math.abs(s - 1) * 1.7), ex = ease(x);
    part.lid.position.y = home.lid + ex * 1.35; part.straw.position.y = home.straw + ex * 1.9; part.cream.position.y = home.cream + ex * 0.85; part.ice.position.y = home.ice + ex * 0.38; part.glass.position.y = home.glass - ex * 1.0;
    part.cream.rotation.y = ex * 2; part.ice.children.forEach((c, n) => { c.userData.y ??= c.position.y; c.position.y = c.userData.y + ex * Math.sin(t * 1.4 + n) * 0.12; });

    happy = Math.max(0, happy - dtm);
    boss.scale.setScalar(pose[6]); boss.position.set(pose[4] * hw * rtl, -hh + pose[5] + Math.sin(t * 1.3) * 0.03, wide ? 0.4 : 0.6);
    boss.rotation.set(ptr.sy * 0.12, ptr.sx * 0.3 - (pose[4] * rtl) * 0.25, happy ? Math.sin(t * 40) * 0.012 : 0);
    const blink = happy ? 1.25 : 0.82 + (Math.sin(t * 0.9) > 0.985 ? 0.9 : 0);
    cat.userData.lids.forEach((l) => (l.rotation.x += (blink - l.rotation.x) * 0.3)); cat.userData.eyes.forEach((e) => e.rotation.set(ptr.sy * 0.35, ptr.sx * 0.5, 0));
    paws.forEach((p, n) => (p.rotation.x = happy ? Math.sin(t * 14 + n * 3) * 0.25 : 0));

    seeds.forEach((b, n) => { // endless vertical drift, faster with scroll
      const range = hh * 3, y = ((((b.y * range + t * 0.12 * b.v + s * 1.3 * b.v) % range) + range) % range) - range / 2;
      m4.compose(v.set(b.x * hw * 1.35, y, b.z), q.setFromEuler(eu.set(b.r + t * 0.3 * b.v, b.r * 2 + t * 0.2, b.r)), sc.setScalar(b.s)); beans.setMatrixAt(n, m4);
    });
    beans.instanceMatrix.needsUpdate = true;
    R.render(scene, cam);
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; R.setAnimationLoop(visible ? frame : null); }).observe(stage);
  R.setAnimationLoop(frame);
  return { dir: (d) => (rtl = d) };
}
