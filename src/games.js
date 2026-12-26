import { t, err } from './i18n.js';
import { esc } from './api.js';
const pic = (s) => Object.assign(new Image(), { src: s });
const best = (k, v, better) => { const old = localStorage['gf_' + k]; if (old == null || better(v, +old)) localStorage['gf_' + k] = v; return localStorage['gf_' + k]; };
const over = (el, title, sub, again) => { const d = document.createElement('div'); d.className = 'result'; d.innerHTML = `<h2>${title}</h2><p>${sub}</p><div class="row"><button class="btn">${t('again')}</button></div>`; d.querySelector('button').onclick = again; el.append(d); d.scrollIntoView({ block: 'nearest' }); };

// Each game returns a stop() called when the sheet closes.
export function catchGame(el) {
  el.innerHTML = `<h2>${t('catchT')}</h2><p>${t('catch')}</p><div class="game"><div class="hud"><span id="sc">0</span><span id="lv">♥♥♥</span></div><canvas width="720" height="900" tabindex="0" aria-label="${t('catchT')}"></canvas></div>`;
  const c = el.querySelector('canvas'), x = c.getContext('2d'), cat = pic('/img/cat.webp'), good = [['/img/menu/croissant.webp', 130, 3], ['/img/menu/cookie.webp', 105, 2]].map(([s, w, p]) => ({ im: pic(s), w, p }));
  let px = 360, goal = 360, score = 0, lives = 3, things = [], wait = 0, time = 0, last = 0, raf, keys = 0;
  const aim = (e) => { const b = c.getBoundingClientRect(); goal = ((e.clientX - b.left) / b.width) * 720; };
  c.onpointermove = aim; c.onpointerdown = aim;
  const key = (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { keys = e.type === 'keydown' ? d : 0; e.preventDefault(); } };
  addEventListener('keydown', key); addEventListener('keyup', key);
  const stop = () => { cancelAnimationFrame(raf); removeEventListener('keydown', key); removeEventListener('keyup', key); };
  const loop = (now) => {
    const d = Math.min((now - last) / 1000 || 0, 0.04); last = now; time += d; wait -= d;
    if (wait < 0) { wait = Math.max(0.32, 0.95 - time * 0.012); const r = Math.random(); things.push({ x: 60 + Math.random() * 600, y: -70, v: 260 + time * 7 + Math.random() * 120, a: Math.random() * 6, k: r < 0.27 ? 'water' : r < 0.42 ? good[0] : r < 0.55 ? good[1] : 'bean' }); }
    goal = Math.max(70, Math.min(650, goal + keys * 900 * d)); px += (goal - px) * Math.min(1, d * 16);
    x.clearRect(0, 0, 720, 900); for (let i = 0; i < 10; i++) { x.fillStyle = i % 2 ? '#0f5a46' : '#126650'; x.fillRect(i * 72, 0, 70, 900); }
    things = things.filter((o) => {
      o.y += o.v * d; o.a += d * 2;
      x.save(); x.translate(o.x, o.y);
      if (o.k === 'water') { x.fillStyle = '#8fd8ff'; x.beginPath(); x.moveTo(0, -44); x.quadraticCurveTo(36, 8, 0, 34); x.quadraticCurveTo(-36, 8, 0, -44); x.fill(); }
      else if (o.k === 'bean') { x.rotate(o.a); x.fillStyle = '#5a2c12'; x.beginPath(); x.ellipse(0, 0, 32, 22, 0, 0, 7); x.fill(); x.strokeStyle = '#d99a5b'; x.lineWidth = 5; x.beginPath(); x.moveTo(-26, 0); x.quadraticCurveTo(-8, -12, 0, 0); x.quadraticCurveTo(8, 12, 26, 0); x.stroke(); }
      else { x.rotate(Math.sin(o.a) * 0.4); x.drawImage(o.k.im, -o.k.w / 2, -o.k.w / 2, o.k.w, o.k.w); }
      x.restore();
      if (o.y > 730 && o.y < 850 && Math.abs(o.x - px) < 95) { if (o.k === 'water') { lives--; navigator.vibrate?.(120); } else score += o.k === 'bean' ? 1 : o.k.p; return false; }
      return o.y < 960;
    });
    if (cat.complete && cat.naturalWidth) x.drawImage(cat, px - 120, 690 + Math.sin(time * 9) * 4, 240, 240);
    el.querySelector('#sc').textContent = `${t('score')} ${score}`; el.querySelector('#lv').textContent = '♥'.repeat(lives) + '♡'.repeat(3 - lives);
    if (lives <= 0) { stop(); return over(el, `${t('score')} ${score}`, `${t('best')} ${best('catch', score, (a, b) => a > b)}`, () => { el.stopGame = catchGame(el); }); }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop); c.focus({ preventScroll: true }); return stop;
}

export function memGame(el) {
  const names = ['iced-latte', 'iced-matcha', 'frappe-fraise', 'croissant', 'mangue', 'cheesecake'], deck = [...names, ...names]; let open = [], moves = 0, done = 0;
  for (let i = deck.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [deck[i], deck[j]] = [deck[j], deck[i]]; }
  el.innerHTML = `<h2>${t('memT')}</h2><div class="hud"><span id="mv">${t('moves')} 0</span></div><div class="mem">${deck.map((n, i) => `<button data-i="${i}" aria-label="${i + 1}"><img src="/img/menu/${n}.webp" alt=""></button>`).join('')}</div>`;
  el.querySelector('.mem').onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.classList.contains('up') || open.length === 2) return;
    b.classList.add('up'); b.setAttribute('aria-label', deck[b.dataset.i]); open.push(b); if (open.length < 2) return;
    el.querySelector('#mv').textContent = `${t('moves')} ${++moves}`; const [a, z] = open;
    if (deck[a.dataset.i] === deck[z.dataset.i]) { a.classList.add('ok'); z.classList.add('ok'); open = []; if (++done === 6) over(el, `${moves} ${t('moves')}`, `${t('best')} ${best('mem', moves, (p, q) => p < q)}`, () => memGame(el)); }
    else setTimeout(() => { open.forEach((o) => { o.classList.remove('up'); o.setAttribute('aria-label', +o.dataset.i + 1); }); open = []; }, 800);
  };
  return () => {};
}

export function wheelGame(el, { prizes, spin, needCard }) {
  el.innerHTML = `<h2>${t('wheelT')}</h2><p>${t('wheel')}</p><div class="wheel"><canvas width="760" height="760"></canvas></div><div class="row" style="justify-content:center"><button class="btn">${t('spin')}</button></div><p class="err" role="alert"></p>`;
  const c = el.querySelector('canvas'), x = c.getContext('2d'), n = prizes.length, step = (Math.PI * 2) / n, col = ['#f47b20', '#11614b', '#ffa93d', '#d93a61', '#fff1d6', '#4e6d16'], btn = el.querySelector('button.btn'), msg = el.querySelector('.err'); let turn = 0;
  document.fonts.load('40px Lalezar').then(() => {
    x.translate(380, 380);
    prizes.forEach((p, i) => { x.fillStyle = col[i % (n % 6 === 1 ? 5 : 6)]; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 360, i * step - Math.PI / 2, (i + 1) * step - Math.PI / 2); x.fill(); x.save(); x.rotate((i + 0.5) * step - Math.PI / 2); x.fillStyle = ['#fff1d6', '#ffa93d', '#f47b20'].includes(x.fillStyle) || i % 6 === 0 || i % 6 === 2 || i % 6 === 4 ? '#06291f' : '#fff'; x.font = '40px Lalezar'; x.textAlign = 'right'; x.textBaseline = 'middle'; x.fillText(p.label, 335, 0, 250); x.restore(); });
    x.lineWidth = 20; x.strokeStyle = '#fff1d6'; x.beginPath(); x.arc(0, 0, 368, 0, 7); x.stroke(); const im = pic('/img/cat.svg'); im.onload = () => { x.fillStyle = '#06291f'; x.beginPath(); x.arc(0, 0, 74, 0, 7); x.fill(); x.drawImage(im, -56, -50, 112, 101); };
  });
  btn.onclick = async () => {
    msg.textContent = ''; btn.disabled = true;
    try {
      const r = await spin(), i = Math.max(0, prizes.findIndex((p) => p.id === r.prize));
      turn += 360 * 6 - ((i + 0.5) * 360) / n - (turn % 360); c.style.transform = `rotate(${turn}deg)`;
      setTimeout(() => { if (!el.isConnected || !el.contains(c)) return; const d = document.createElement('div'); d.className = 'result'; d.innerHTML = `<h2>${esc(r.label)}</h2><p>${t(r.win ? 'won' : 'lost')}</p>`; btn.parentNode.replaceWith(d); }, 4700);
    } catch (e) { if (e.message === 'no_card') return needCard(); msg.textContent = err(e); btn.disabled = false; }
  };
  return () => {};
}
