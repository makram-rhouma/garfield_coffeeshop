import { LANGS, t, lang, li, setLang, err, locale } from './i18n.js';
import { load, rpc, esc, dt, slots, openNow } from './api.js';
import { plan } from './plan.js';
import { Q, R, score } from './quiz.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const store = (k, d) => { try { return JSON.parse(localStorage[k]) ?? d; } catch { return d; } }, keep = (k, v) => (localStorage[k] = JSON.stringify(v));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, url = new URLSearchParams(location.search), CATS = ['hot', 'iced', 'matcha', 'frappe', 'fresh', 'food'], STEPS = ['new', 'preparing', 'ready', 'done'];
const PAW = '<svg viewBox="0 0 40 38" CLS aria-hidden="true"><ellipse cx="20" cy="26" rx="11" ry="9"/><ellipse cx="6" cy="16" rx="4.4" ry="6"/><ellipse cx="15" cy="8" rx="4.4" ry="6"/><ellipse cx="25" cy="8" rx="4.4" ry="6"/><ellipse cx="34" cy="16" rx="4.4" ry="6"/></svg>';
let D, cat = 'all', cart = store('gfCart', {}), me = store('gfMe', {}), card = null, order = store('gfOrder', null), scene, sheetStop = null;
const uuid = /^[0-9a-f-]{36}$/i;
if (uuid.test(url.get('card') || '')) localStorage.gfCard = url.get('card');
if (url.get('table')) sessionStorage.gfTable = parseInt(url.get('table')) || '';
if (url.has('card')) history.replaceState(null, '', location.pathname + '#card'); // keep the card id out of screenshots and shared links

const toast = (m) => { const e = $('#toast'); if (e.showPopover) { e.popover = 'manual'; if (e.matches(':popover-open')) e.hidePopover(); e.showPopover(); } /* stays above an open sheet */ e.textContent = m; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 3200); };
const sheet = $('#sheet'), body = $('#sheetbody');
const show = (html) => { sheetStop?.(); sheetStop = null; body.innerHTML = html; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; return body; };
sheet.addEventListener('close', () => { if (sheet.open) return; /* reopened before this async event */ sheetStop?.(); sheetStop = null; body.innerHTML = ''; });
sheet.addEventListener('click', (e) => e.target === sheet && sheet.close());

const field = (n, type = 'text', o = '', label = n) => `<label class="${o.includes('data-half') ? 'half' : ''}">${t(label)}<input name="${n}" type="${type}" ${o}></label>`;
// Only the loyalty card needs the phone: it is how the team finds a lost card.
const who = (needPhone) => field('name', 'text', `required minlength="2" maxlength="60" autocomplete="name" value="${esc(me.name)}"`) + field('phone', 'tel', `${needPhone ? 'required' : ''} inputmode="tel" autocomplete="tel" placeholder="2X XXX XXX" value="${esc(me.phone)}"`, needPhone ? 'phone' : 'phoneOpt');
// Wires a form: disables the button while sending, shows the translated error, remembers name and phone.
function submit(form, send) {
  form.onsubmit = async (e) => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(form)), b = $('button.btn', form), m = $('.err', form); b.disabled = true; m.textContent = '';
    if ('phone' in f) { keep('gfMe', (me = { name: f.name, phone: f.phone || me.phone })); const F = $('#bookform'); F.name.value ||= me.name; F.phone.value ||= me.phone || ''; }
    try { await send(f); } catch (x) { m.textContent = err(x); } finally { b.disabled = false; }
  };
}
const ERR = '<p class="err" role="alert"></p>';

/* ---------- Menu + order ---------- */
const item = (id) => D.menu_items.find((m) => m.id == id);
const photo = (i) => (i.image.startsWith('/img/menu/') ? '' : 'photo');
function menu() {
  $('#cats').innerHTML = ['all', ...CATS.filter((c) => D.menu_items.some((m) => m.category === c))].map((c) => `<button data-act="cat" data-c="${c}" aria-pressed="${c === cat}">${t(c)}</button>`).join('');
  $('#draft').hidden = D.settings.prices_final === '1';
  $('#items').innerHTML = D.menu_items.filter((m) => cat === 'all' || m.category === cat).map((m) => `<article class="item c-${esc(m.category)} ${m.available ? '' : 'off'}" style="--vt:m${m.id}">
    <img class="${photo(m)}" src="${esc(m.image || '/img/cat.webp')}" alt="" loading="lazy" width="320" height="320">${m.badge ? `<span class="tag">${esc(t(m.badge))}</span>` : ''}
    <h3>${esc(m.name)}</h3><p>${esc(m.descr)}</p><footer><b dir="ltr">${dt(m.price)}</b>${m.available ? `<button class="add" data-act="add" data-id="${m.id}" aria-label="${t('add')} ${esc(m.name)}">${t('add')} +</button>` : t('soldout')}</footer></article>`).join('');
}
function count() { const n = Object.values(cart).reduce((a, b) => a + b, 0); $('#count').textContent = n; $('#count2').textContent = n || ''; keep('gfCart', cart); }
function add(id, n = 1) { cart[id] = Math.min(20, (cart[id] || 0) + n); if (cart[id] < 1) delete cart[id]; count(); }
function fly(btn) {
  const src = $('img', btn.closest('.item')), to = $$('[data-act=cart]').find((b) => b.offsetParent)?.getBoundingClientRect(); if (calm || !to) return;
  const a = src.getBoundingClientRect(), g = src.cloneNode(); g.className = 'fly'; g.style.cssText = `left:${a.left + a.width / 2 - 45}px;top:${a.top + 30}px`; document.body.append(g);
  g.animate([{ transform: 'none' }, { transform: `translate(${(to.left - a.left) / 2}px,-90px) scale(1.1) rotate(20deg)`, offset: 0.4 }, { transform: `translate(${to.left - a.left - a.width / 2 + 45}px,${to.top - a.top - 40}px) scale(.15) rotate(200deg)` }], { duration: 750, easing: 'cubic-bezier(.4,0,.4,1)' }).onfinish = () => g.remove();
}
function cartSheet() {
  Object.keys(cart).forEach((id) => item(id)?.available || delete cart[id]); count();
  const ids = Object.keys(cart); if (!ids.length) return show(`<div class="result"><img src="/img/cat.webp" alt=""><p>${t('empty')}</p><div class="row"><a class="btn" href="#menu" data-act="close">${t('menu')}</a></div></div>`);
  const old = $('#orderform') && Object.fromEntries(new FormData($('#orderform'))), table = old?.table ?? sessionStorage.gfTable ?? '', kind = old?.kind || 'table';
  show(`<h2>${t('myOrder')}</h2>${ids.map((id) => { const m = item(id); return `<div class="line"><img src="${esc(m.image || '/img/cat.webp')}" alt=""><span>${esc(m.name)}</span><span class="qty"><button data-act="less" data-id="${id}" aria-label="− ${esc(m.name)}">−</button><b>${cart[id]}</b><button data-act="more" data-id="${id}" aria-label="+ ${esc(m.name)}">+</button></span><b dir="ltr">${dt(m.price * cart[id])}</b></div>`; }).join('')}
    <div class="sum"><span>${t('total')}</span><span dir="ltr">${dt(ids.reduce((s, id) => s + item(id).price * cart[id], 0))}</span></div>
    <form class="form" id="orderform"><div class="seg"><label><input type="radio" name="kind" value="table" ${kind === 'table' ? 'checked' : ''}><span>${t('here')}</span></label><label><input type="radio" name="kind" value="pickup" ${kind === 'pickup' ? 'checked' : ''}><span>${t('pickup')}</span></label></div>
    <div id="tablebox">${field('table', 'number', `min="1" max="${Math.max(1, ...D.floor_plan.map((p) => p.no || 0))}" inputmode="numeric" value="${esc(table)}"`)}<p class="tip">${t('noTable')}</p>${tables().length ? `<details><summary>${t('findTable')}</summary><div id="mytable">${plan(D.floor_plan, (p) => (p.no == null ? {} : { label: `${t('tableNo')} ${p.no}`, cls: p.no == table ? 'sel' : '' }))}</div></details>` : ''}</div>${who()}${field('note', 'text', `maxlength="300" value="${esc(old?.note)}"`)}<p>${t('payThere')}</p>${ERR}<button class="btn">${t('send')}</button></form>`);
  const f = $('#orderform'), sync = () => { const on = f.kind.value === 'table'; $('#tablebox').hidden = !on; f.table.disabled = !on; }; f.onchange = sync; sync();
  const pick = (g) => { f.table.value = tables().find((p) => p.id == g.dataset.id).no; $$('#mytable .spot').forEach((x) => x.classList.toggle('sel', x === g)); };
  if ($('#mytable')) { $('#mytable').onclick = (e) => { const g = e.target.closest('.spot[role]'); if (g) pick(g); }; $('#mytable').onkeydown = (e) => { const g = e.target.closest('.spot[role]'); if (g && ['Enter', ' '].includes(e.key)) { e.preventDefault(); pick(g); } }; }
  submit(f, async (v) => {
    order = await rpc('place_order', { p_name: v.name, p_phone: v.phone, p_kind: v.kind, p_table: v.kind === 'table' && v.table ? +v.table : null, p_note: v.note, p_items: Object.entries(cart).map(([id, qty]) => ({ id: +id, qty })) });
    order.at = Date.now(); keep('gfOrder', order); cart = {}; count(); orderSheet(); track();
  });
}
function orderSheet() {
  const at = STEPS.indexOf(order.status);
  show(`<h2 id="ordertitle">${t('myOrder')} #${order.num}</h2><p>${t('total')} <b dir="ltr">${dt(order.total)}</b>. ${t('payThere')}</p><ol class="track">${order.status === 'cancelled' ? `<li class="on">${t('st_cancelled')}</li>` : STEPS.map((s, i) => `<li class="${i === at ? 'on' : ''}">${t('st_' + s)}</li>`).join('')}</ol><button class="btn" data-act="game" data-g="catch">${t('play')}</button>`);
}
function pill() { $('.pill')?.remove(); if (order) document.body.insertAdjacentHTML('beforeend', `<button class="btn small pill" data-act="order">#${order.num} · ${t('st_' + order.status)}</button>`); }
async function track() {
  clearTimeout(track.t); if (!order) return;
  if (Date.now() - order.at > 6 * 36e5 || (['done', 'cancelled'].includes(order.status) && Date.now() - (order.end ||= Date.now()) > 6e5)) { order = null; keep('gfOrder', null); return pill(); }
  pill();
  if (!['done', 'cancelled'].includes(order.status) && !document.hidden) try {
    const n = await rpc('get_order', { p_id: order.id });
    if (n && n.status !== order.status) { order.status = n.status; toast(`#${order.num} · ${t('st_' + n.status)}`); if (n.status === 'ready') navigator.vibrate?.([200, 100, 200]); pill(); if ($('#ordertitle')) orderSheet(); }
  } catch { /* offline: try again on the next tick */ }
  keep('gfOrder', order); track.t = setTimeout(track, 8000);
}

/* ---------- Quiz + games ---------- */
function quiz(answers = []) {
  const ar = lang === 'ar' ? 1 : 0, n = answers.length;
  if (n < Q.length) {
    const [q, opts] = Q[n]; show(`<div class="bar"><i style="width:${((n + 1) / Q.length) * 100}%"></i></div><h2 class="in">${q[ar]}</h2><div class="opts">${opts.map((o, i) => `<button class="in" style="animation-delay:${i * 60}ms">${o[ar]}</button>`).join('')}</div>`);
    $$('.opts button', body).forEach((b, i) => (b.onclick = () => quiz([...answers, opts[i][2]]))); return;
  }
  const k = score(answers), [name, text] = R[k], image = `/img/menu/${k}.webp`, m = D.menu_items.find((i) => i.image === image && i.available);
  show(`<div class="result"><img src="${image}" alt=""><p>${t('youAre')}</p><h2>${name[ar]}</h2><p>${text[ar]}</p><div class="row">${m ? `<button class="btn" data-act="add" data-id="${m.id}">${t('add')} +</button>` : ''}<button class="btn ghost" id="sharequiz">${t('share')}</button><button class="btn ghost" data-act="quiz">${t('again')}</button></div></div>`);
  $('#sharequiz').onclick = (e) => doShare(e.target, { title: name[ar], sub: text[ar], image, url: location.origin + '/#quiz' });
}
async function doShare(btn, o) { btn.disabled = true; try { const { share } = await import('./share.js'); if ((await share(o)) === 'saved') toast(t('saved')); } finally { btn.disabled = false; } }
async function game(g) {
  const G = await import('./games.js'); show('');
  sheetStop = g === 'catch' ? G.catchGame(body) : g === 'mem' ? G.memGame(body) : G.wheelGame(body, { prizes: D.prizes, needCard: () => { toast(t('needCard')); cardForm(); }, spin: async () => { if (!localStorage.gfCard) throw new Error('no_card'); const r = await rpc('spin_wheel', { p_id: localStorage.gfCard }); setTimeout(loadCard, 5000); return r; } });
}

/* ---------- Loyalty card ---------- */
async function loadCard() {
  const id = localStorage.gfCard; card = null;
  if (id) { try { card = await rpc('get_card', { p_id: id }); if (card) keep('gfCardData', card); else localStorage.removeItem('gfCard'); } catch { card = store('gfCardData', null); } }
  drawCard();
}
function drawCard() {
  const need = card?.need || +D.settings.stamps_needed || 9, n = card?.stamps || 0, was = $('.flip')?.classList.contains('on');
  $('#cardbox').innerHTML = `<button class="flip ${was ? 'on' : ''}" ${card ? 'data-act="flip"' : 'data-act="newcard"'} aria-label="${card ? t('flip') : t('getCard')}"><span><span class="face"><header><span>${esc(card?.name || 'Garfield Club')}</span><img src="/img/logo.jpg" alt=""></header><span class="paws">${Array.from({ length: need }, (_, i) => PAW.replace('CLS', i < n ? 'class="on"' : '')).join('')}</span><small>${card ? (n >= need ? t('ready') : `${n}/${need} · ${t('left')} ${need - n}`) : t('getCard')}</small></span><span class="face back"><img id="qr" alt="QR"></span></span></button>`;
  $('#cardside').innerHTML = card ? `<p>${t('flip')}</p>${card.wins.length ? `<h3 style="margin-top:22px">${t('prizes')}</h3><ul class="wins">${card.wins.map((w) => `<li>${esc(w.label)} · ${new Date(w.expires_at).toLocaleDateString(locale())}</li>`).join('')}</ul>` : ''}` : `<div class="row"><button class="btn" data-act="newcard">${t('getCard')}</button></div>`;
  if (card) import('qrcode').then((q) => q.toDataURL('GF:' + card.id, { width: 480, margin: 1, color: { dark: '#06291f', light: '#fff1d6' } })).then((s) => $('#qr') && ($('#qr').src = s));
}
function cardForm() {
  show(`<h2>${t('cardT')}</h2><p>${t('cardP')}</p><form class="form">${who(true)}${ERR}<button class="btn">${t('getCard')}</button></form>`);
  submit($('form', body), async (v) => { localStorage.gfCard = await rpc('create_card', { p_name: v.name, p_phone: v.phone }); await loadCard(); sheet.close(); $('#card').scrollIntoView(); });
}

/* ---------- Events, gallery, reviews, booking, contact ---------- */
function events() {
  $('#evlist').innerHTML = D.events.map((e) => { const d = new Date(e.starts_at), f = (o) => d.toLocaleString(locale(), { timeZone: 'Africa/Tunis', ...o }), full = e.capacity && e.joined >= e.capacity; return `<article class="ev" id="ev${e.id}"><time datetime="${esc(e.starts_at)}"><b>${f({ day: '2-digit' })}</b>${f({ month: 'long' })}<br>${f({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}</time><div><h3>${esc(e.title)}</h3><p>${esc(e.descr)}</p>${e.joined ? `<p><b>${e.joined}${e.capacity ? '/' + e.capacity : ''} ${t('going')}</b></p>` : ''}${e.image ? `<img src="${esc(e.image)}" alt="" loading="lazy">` : ''}</div><div class="row"><button class="btn" data-act="join" data-id="${e.id}" ${full ? 'disabled' : ''}>${t(full ? 'fullE' : 'join')}</button><button class="btn dark" data-act="shareev" data-id="${e.id}">${t('share')}</button></div></article>`; }).join('') || `<div class="none"><img src="/img/cat.webp" alt=""><p>${t('noEvents')}</p></div>`;
}
function join(id) {
  const e = D.events.find((x) => x.id == id); show(`<h2>${esc(e.title)}</h2><form class="form">${who()}${ERR}<button class="btn">${t('join')}</button></form>`);
  submit($('form', body), async (v) => { await rpc('join_event', { p_event: e.id, p_name: v.name, p_phone: v.phone }); e.joined++; events(); sheet.close(); toast(t('joined')); });
}
function rest() {
  $('#gallery').innerHTML = D.gallery.map((g) => `<figure>${g.kind === 'video' ? `<video src="${esc(g.url)}" muted loop playsinline controls preload="metadata"></video>` : `<img src="${esc(g.url)}" alt="${esc(g.caption)}" loading="lazy">`}<figcaption>${esc(g.caption)}</figcaption></figure>`).join('');
  $('#revlist').innerHTML = D.reviews.length ? `<div class="revs">${D.reviews.map((r) => `<blockquote><div class="stars" role="img" aria-label="${r.rating}/5">${'★'.repeat(r.rating)}<i>${'★'.repeat(5 - r.rating)}</i></div><p>${esc(r.comment)}</p><b>${esc(r.name)}</b></blockquote>`).join('')}</div>` : `<p>${t('noRev')}</p>`;
  const S = D.settings, link = (u) => (/^https:\/\//.test(u) ? u : '#'); $('#google').href = link(S.google_url); $('#ig').href = link(S.instagram); $('#fb').href = link(S.facebook);
  const wa = S.whatsapp.replace(/\D/g, '');
  $('#contact').innerHTML = [['address', esc(S.address)], ['hours', `<span dir="ltr">${esc(S.open)} – ${esc(S.close)}</span>`], ['phone', S.phone ? `<a dir="ltr" href="tel:${esc(S.phone.replace(/[^\d+]/g, ''))}">${esc(S.phone)}</a>` : t('soon')], ['email', S.email ? `<a href="mailto:${esc(S.email)}">${esc(S.email)}</a>` : t('soon')]].map(([k, v]) => `<div><dt>${t(k)}</dt><dd>${v}</dd></div>`).join('');
  $('#contactbtn').innerHTML = `<a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(S.map_query)}">${t('directions')}</a>${wa ? `<a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/${wa.length === 8 ? '216' + wa : wa}">WhatsApp</a>` : ''}`;
  $('#map').src ||= `https://www.google.com/maps?q=${encodeURIComponent(S.map_query)}&z=16&output=embed`;
  const on = openNow(S); $('#status').className = 'status' + (on ? ' open' : ''); $('#status').textContent = `${t(on ? 'openNow' : 'closedNow')} ${on ? S.close : S.open}`;
  booking();
}

/* ---------- Booking: pick the table on the plan ---------- */
let seat = null, taken = [], asked = 0;
const tables = () => D.floor_plan.filter((p) => p.no != null);
function booking() {
  const F = $('#bookform'), old = F.day ? Object.fromEntries(new FormData(F)) : {}, S = D.settings, day = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Tunis' }), room = tables().length > 0;
  F.className = room ? 'room' : '';
  F.innerHTML = `<div class="form when">${field('day', 'date', `data-half required min="${day(0)}" max="${day(59)}" value="${esc(old.day || day(0))}"`)}<label class="half">${t('time')}<select name="time">${slots(S.open).map((h) => `<option ${h === (old.time || '18:00') ? 'selected' : ''}>${h}</option>`).join('')}</select></label>
    <div class="guests"><label for="people">${t('people')}</label><span><button type="button" data-n="-1" aria-label="${t('minus')}">−</button><input id="people" name="people" type="number" required min="1" max="20" inputmode="numeric" value="${esc(old.people || 2)}"><button type="button" data-n="1" aria-label="${t('plus')}">+</button></span></div></div>
    ${room ? `<div class="floor"><div id="floor"></div><ul class="legend">${[['', 'lFree'], ['l-sel', 'lSel'], ['l-taken', 'lTaken'], ['l-small', 'lSmall']].map(([c, k]) => `<li><i class="${c}"></i>${t(k)}</li>`).join('')}</ul></div>` : ''}
    <div class="form me">${room ? '<p class="seat" id="seat" aria-live="polite"></p>' : ''}${who()}${field('note', 'text', `maxlength="300" value="${esc(old.note)}"`)}${ERR}<button class="btn">${t('book')}</button></div>`;
  F.onclick = (e) => { const b = e.target.closest('[data-n]'), g = e.target.closest('.spot[role]'); if (b) { F.people.value = Math.min(20, Math.max(1, +F.people.value + +b.dataset.n)); drawFloor(); } else if (g) choose(g); };
  F.onkeydown = (e) => { const g = e.target.closest('.spot[role]'); if (g && ['Enter', ' '].includes(e.key)) { e.preventDefault(); choose(g); } };
  F.onchange = (e) => { if (['day', 'time'].includes(e.target.name)) free(); else if (e.target.name === 'people') drawFloor(); };
  submit(F, async (v) => {
    if (room && !seat && !big()) throw new Error('pick_table');
    try { await rpc('book_table', { p_name: v.name, p_phone: v.phone, p_day: v.day, p_time: v.time, p_people: +v.people, p_note: v.note, ...(seat && { p_table: seat }) }); } catch (x) { if (x.message === 'taken') { seat = null; free(); } throw x; }
    show(`<div class="result"><img src="/img/cat.webp" alt=""><h2>${seat ? `${t('tableNo')} ${seat}` : t('book')}</h2><p><b dir="ltr">${new Date(v.day + 'T12:00').toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' })}, ${v.time}</b></p><p>${t(v.phone ? 'booked' : 'bookedNo')}</p></div>`); seat = null; free();
  });
  if (room) { drawFloor(); free(); }
}
const big = () => +$('#people').value > Math.max(...tables().map((p) => p.seats));
async function free() { // which tables are held at the chosen time
  if (!tables().length) return; const F = $('#bookform'), n = ++asked;
  try { const r = await rpc('taken_tables', { p_day: F.day.value, p_time: F.time.value }); if (n === asked) { taken = r; drawFloor(); } } catch { /* the database checks again when booking */ }
}
function choose(g) { if (g.getAttribute('aria-disabled')) return; const p = tables().find((x) => x.id == g.dataset.id); seat = seat === p.no ? null : p.no; drawFloor(); $(`#floor [data-id="${p.id}"]`).focus({ preventScroll: true }); }
function drawFloor() {
  if (!$('#floor')) return; const n = +$('#people').value, no = (p) => taken.includes(p.no) || p.seats < n; if (seat && no(tables().find((p) => p.no === seat))) seat = null;
  const still = $('#floor').innerHTML !== ''; // only the first drawing pops in
  $('#floor').innerHTML = plan(D.floor_plan, (p) => { if (p.no == null) return {}; const tk = taken.includes(p.no), k = tk ? 'taken' : p.seats < n ? 'small' : p.no === seat ? 'sel' : ''; return { cls: k, off: tk || p.seats < n, label: `${t('tableNo')} ${p.no}, ${p.seats} ${t('seats')}, ${t({ taken: 'lTaken', small: 'lSmall', sel: 'lSel' }[k] || 'lFree')}` }; }).replace('class="plan"', `class="plan ${still ? 'still' : ''}"`);
  const p = tables().find((x) => x.no === seat); $('#seat').classList.toggle('on', !!p); $('#seat').innerHTML = p ? `<b>${t('tableNo')} ${p.no}</b> ${p.seats} ${t('seats')}` : t(big() ? 'bigGroup' : tables().every(no) ? 'noneFree' : 'pick');
}
function review() {
  show(`<h2>${t('rate')}</h2><form class="form"><fieldset class="rate" dir="ltr">${[5, 4, 3, 2, 1].map((n) => `<label title="${n}"><input type="radio" name="rating" value="${n}" required aria-label="${n}/5" ${n === 5 ? 'checked' : ''}>★</label>`).join('')}</fieldset>${field('name', 'text', `required minlength="2" maxlength="60" value="${esc(me.name)}"`)}<label>${t('comment')}<textarea name="comment" maxlength="500"></textarea></label>${ERR}<button class="btn">${t('send')}</button></form>`);
  submit($('form', body), async (v) => { await rpc('add_review', { p_name: v.name, p_rating: +v.rating, p_comment: v.comment }); show(`<div class="result"><img src="/img/cat.webp" alt=""><p>${t('thanks')}</p><div class="row"><a class="btn" target="_blank" rel="noopener" href="${esc($('#google').href)}">${t('rateG')}</a></div></div>`); });
}

/* ---------- "More" sheet on phones ---------- */
function more() {
  const ico = (i) => `<svg><use href="#i-${i}"/></svg>`;
  show(`<h2>${t('more')}</h2><div class="tiles">${[['play', 'play'], ['quiz', 'quizS'], ['card', 'card'], ['events', 'events'], ['vibes', 'photos', 'photos'], ['reviews', 'revS'], ['visit', 'visit']].map(([id, k, i]) => `<a href="#${id}" data-act="close">${ico(i || id)}${t(k)}</a>`).join('')}<a href="${esc($('#ig').href)}" target="_blank" rel="noopener">${ico('insta')}Instagram</a></div>
    <p class="langt">${t('language')}</p><div class="langs">${LANGS.map(([k, n]) => `<button data-act="lang" data-l="${k}" lang="${k === 'tn' ? 'aeb-Latn' : k}" aria-pressed="${k === lang}">${n}</button>`).join('')}</div>
    <a class="adm" href="/admin.html"><i>${ico('lock')}</i><span><b>${t('admin')}</b>${t('adminS')}</span></a>`);
}

/* ---------- Wiring ---------- */
const ACT = {
  cart: () => (order && !Object.keys(cart).length ? orderSheet() : cartSheet()), order: orderSheet, close: () => sheet.close(), quiz: () => quiz(), game: (b) => game(b.dataset.g), newcard: cardForm, review, nav: more, lang: (b) => { setLang(b.dataset.l); $('#lang').value = lang; draw(); more(); },
  flip: (b) => b.classList.toggle('on'), more: (b) => (add(b.dataset.id), cartSheet()), less: (b) => (add(b.dataset.id, -1), cartSheet()), join: (b) => join(b.dataset.id),
  add: (b) => { add(b.dataset.id); if (b.closest('.item')) fly(b); else cartSheet(); /* from the quiz: go straight to the order */ toast(`${item(b.dataset.id).name} ${t('added')}`); },
  cat: (b) => { cat = b.dataset.c; document.startViewTransition && !calm ? document.startViewTransition(menu) : menu(); },
  shareev: (b) => { const e = D.events.find((x) => x.id == b.dataset.id); doShare(b, { title: e.title, sub: new Date(e.starts_at).toLocaleString(locale(), { timeZone: 'Africa/Tunis', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) + ' ' + e.descr, image: e.image, url: `${location.origin}/?event=${e.id}` }); },
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) ACT[b.dataset.act](b); });
document.addEventListener('pointermove', (e) => { // 3D tilt
  if (calm || e.pointerType === 'touch') return; const el = e.target.closest?.('.item, .flip'); if (tilt.el && tilt.el !== el) tilt.el.style.transform = ''; tilt.el = el?.matches('.item') ? el : null; if (!el) return;
  const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
  if (el.matches('.flip')) { el.style.setProperty('--ry', x * 34 + 'deg'); el.style.setProperty('--rx', -y * 26 + 'deg'); } else el.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 10}deg)`;
}, { passive: true });
const tilt = { el: null }, stage = $('.stage');
addEventListener('scroll', () => { $('.top').classList.toggle('on', scrollY > innerHeight * 0.6); stage.style.setProperty('--p', Math.min(1, scrollY / innerHeight)); }, { passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { track(); if (card) loadCard(); } });

function draw() { setLang(lang); document.body.dataset.demo = t('demo'); menu(); events(); rest(); drawCard(); pill(); scene?.dir(lang === 'ar' ? -1 : 1); }
$('#lang').innerHTML = LANGS.map(([k, n]) => `<option value="${k}">${n}</option>`).join(''); $('#lang').value = lang; $('#lang').onchange = (e) => { setLang(e.target.value); draw(); };
setLang(lang);
if (url.has('demo')) document.body.classList.add('demo');
D = await load(); document.body.classList.toggle('demo', !!D.demo); count(); draw(); track(); await loadCard(); // before jumping to a link: it changes the page height
if (url.get('event')) $('#ev' + parseInt(url.get('event')))?.scrollIntoView({ behavior: 'instant', block: 'center' }); else if (location.hash.length > 1 || url.get('table')) document.getElementById(location.hash.slice(1) || 'menu')?.scrollIntoView({ behavior: 'instant' });

// Lights the dock tab of the section in the middle of the screen; sections behind "More" light that button.
const dock = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; const on = $(`.dock [href="#${e.target.id}"]`) || $('.dock [data-act=nav]'); $$('.dock > *').forEach((b) => b.toggleAttribute('aria-current', b === on)); }), { rootMargin: '-50% 0px -49% 0px' });
$$('main > [id]').forEach((s) => dock.observe(s));
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add(e.target.matches('.neon') ? 'lit' : 'in'); io.unobserve(e.target); } }), { threshold: 0.15 });
$$('.wrap h2, .arcade button, .neon, .fan, .reel').forEach((e) => io.observe(e));
import('./scene.js').then((m) => m.startScene($('#gl'), stage, { calm, onCat: () => toast(t('purr')) })).then((s) => { scene = s; s.dir(lang === 'ar' ? -1 : 1); stage.classList.add('live'); }).catch((e) => console.warn('3D off:', e.message)); // the poster image stays
