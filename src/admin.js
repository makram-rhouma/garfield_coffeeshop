import { SUPA, KEY, esc, dt } from './api.js';
import { plan } from './plan.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const DEMO = new URLSearchParams(location.search).has('demo'), CAT = { hot: 'Chaud', iced: 'Glacé', matcha: 'Matcha', frappe: 'Frappuccino', fresh: 'Frais', food: 'À croquer' };
const MSG = { 'Invalid login credentials': 'E-mail ou mot de passe incorrect.', 'Email not confirmed': 'Compte pas encore confirmé dans Supabase.', forbidden: "Vous n'avez pas ce droit.", no_card: 'Carte introuvable.', cooldown: 'Carte déjà tamponnée il y a moins de 2 minutes.', not_ready: "La carte n'est pas encore complète.", used: 'Lot déjà utilisé ou expiré.', no_user: "Aucun compte avec cet e-mail. Créez-le d'abord dans Supabase > Authentication.", 'duplicate key value violates unique constraint "floor_plan_no_key"': 'Ce numéro de table existe déjà.', 'new row for relation "floor_plan" violates check constraint "floor_plan_kind"': 'Une table a un numéro (1 à 999) et 1 à 20 places.', not_yourself: 'Vous ne pouvez pas modifier votre propre rôle.' };
const say = (e) => MSG[e.message] || (/floor_plan.*schema cache/.test(e.message) ? 'Relancez le fichier supabase/schema.sql dans Supabase pour activer le plan de salle.' : '') || 'Erreur : ' + e.message;
let db, role, view = 'orders', timer, seen = null, stopCam = null;

async function live() {
  const { createClient } = await import('@supabase/supabase-js'), sb = createClient(SUPA, KEY), ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  return {
    login: async (email, password) => ok(await sb.auth.signInWithPassword({ email, password })), logout: () => sb.auth.signOut(), session: async () => !!(await sb.auth.getSession()).data.session,
    rpc: async (f, a) => ok(await sb.rpc(f, a)), list: async (t, order = 'id', asc = true, limit = 1000) => ok(await sb.from(t).select('*').order(order, { ascending: asc }).limit(limit)),
    // An update blocked by row security returns zero rows, not an error: treat that as a refusal.
    save: async (t, row, key = 'id') => { const q = key === 'key' ? sb.from(t).upsert(row) : row.id ? sb.from(t).update(row).eq('id', row.id) : sb.from(t).insert(row); if (!ok(await q.select()).length) throw new Error('forbidden'); },
    del: async (t, id) => { if (!ok(await sb.from(t).delete().eq('id', id).select()).length) throw new Error('forbidden'); },
    upload: async (file) => { const ext = { 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm' }[file.type], path = `${crypto.randomUUID()}.${ext}`; ok(await sb.storage.from('media').upload(path, file, { contentType: file.type, cacheControl: '31536000' })); return sb.storage.from('media').getPublicUrl(path).data.publicUrl; },
  };
}
const toast = (m) => { const e = $('#toast'); if (e.showPopover) { e.popover = 'manual'; if (e.matches(':popover-open')) e.hidePopover(); e.showPopover(); } /* stays above an open dialog */ e.textContent = m; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 3500); };
const dlg = $('#dlg'), modal = (h) => { dlg.innerHTML = `<button class="x" aria-label="Fermer">×</button>${h}`; $('.x', dlg).onclick = () => dlg.close(); if (!dlg.open) dlg.showModal(); return dlg; };
const when = (d) => new Date(d).toLocaleString('fr-FR', { timeZone: 'Africa/Tunis', weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const day = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Africa/Tunis' });
const wa = (p, text) => { const n = p.replace(/\D/g, ''); return !n ? '' : `<a class="b wa" target="_blank" rel="noopener" href="https://wa.me/${n.length === 8 ? '216' + n : n}?text=${encodeURIComponent(text)}">WhatsApp</a>`; };
// Phones shoot 5 MB photos: shrink to 1600 px webp before upload.
async function shrink(file) {
  if (file.type.startsWith('video/')) { if (file.size > 20e6 || !/mp4|webm/.test(file.type)) throw new Error('vidéo MP4 ou WebM de 20 Mo maximum'); return file; }
  const b = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  const out = await new Promise((r) => c.toBlob(r, 'image/webp', 0.84)); if (out.type === 'image/webp') return out; throw new Error('ce navigateur ne convertit pas en WebP, utilisez Chrome');
}

/* ---------- Editable tables: [field, label, type, options] ---------- */
const FORMS = {
  menu_items: { title: 'Menu', order: 'sort', f: [['name', 'Nom', 'text', 1], ['category', 'Catégorie', 'select', CAT], ['price', 'Prix (DT)', 'number', 1], ['descr', 'Description', 'text'], ['badge', 'Étiquette', 'select', { '': 'Aucune', top: 'Top', new: 'Nouveau' }], ['image', 'Photo', 'file'], ['sort', 'Ordre', 'int'], ['available', 'Disponible', 'check']], row: (r) => [r.image, r.name, `${CAT[r.category] || r.category} · ${dt(r.price)}`], flag: 'available', on: 'Disponible', off: 'Épuisé', share: (r) => ({ title: r.name, sub: r.descr, image: r.image, url: location.origin + '/#menu' }) },
  events: { title: 'Événements', order: 'starts_at', f: [['title', 'Titre', 'text', 1], ['descr', 'Description', 'area'], ['starts_at', 'Date et heure', 'date', 1], ['capacity', 'Places (0 = illimité)', 'int'], ['image', 'Affiche', 'file'], ['published', 'Publié', 'check']], row: (r) => [r.image, r.title, `${when(r.starts_at)} · ${r.joined || 0} inscrits`], flag: 'published', on: 'Publié', off: 'Caché', share: (r) => ({ title: r.title, sub: when(r.starts_at) + ' ' + r.descr, image: r.image, url: `${location.origin}/?event=${r.id}` }), guests: true },
  gallery: { title: 'Photos et vidéos', order: 'sort', f: [['url', 'Photo ou vidéo', 'file', 1], ['caption', 'Légende', 'text'], ['sort', 'Ordre', 'int'], ['visible', 'Visible', 'check']], row: (r) => [r.kind === 'video' ? '' : r.url, r.caption || '(sans légende)', r.kind === 'video' ? 'Vidéo' : 'Photo'], flag: 'visible', on: 'Visible', off: 'Cachée', share: (r) => ({ title: r.caption || 'Garfield', image: r.kind === 'video' ? '' : r.url }) },
  prizes: { title: 'Roue des cadeaux', order: 'id', f: [['label', 'Texte', 'text', 1], ['weight', 'Chance (plus grand = plus fréquent)', 'int'], ['win', "C'est un cadeau", 'check'], ['active', 'Actif', 'check']], row: (r, all) => ['', r.label, `${r.active ? Math.round((r.weight / (all.filter((x) => x.active).reduce((s, x) => s + x.weight, 0) || 1)) * 100) : 0} % de chance`], flag: 'active', on: 'Actif', off: 'Inactif' },
  floor_plan: { f: [['no', 'Numéro de la table', 'int', 1], ['seats', 'Nombre de places', 'int', 1], ['active', 'Réservable en ligne', 'check']], flag: 'active', view: floor, gone: 'Supprimer cette table ? Les réservations déjà prises gardent son numéro.' },
  floor_mark: { t: 'floor_plan', f: [['label', 'Nom (Comptoir, Entrée, Terrasse…)', 'text', 1], ['active', 'Visible', 'check']], flag: 'active', view: floor },
};
/* ---------- Room plan ---------- */
async function floor() {
  const rows = await db.list('floor_plan'), tabs = rows.filter((r) => r.no != null);
  main(`<header><h1>Plan de salle</h1><p><b>${tabs.length}</b> tables, <b>${tabs.reduce((s, r) => s + r.seats, 0)}</b> places</p></header><div class="floorbar"><button class="b pri" id="addt">Ajouter une table</button><button class="b" id="addm">Ajouter un repère</button><button class="b" id="qr">Imprimer les QR des tables</button></div><p>Glissez une table pour la placer, touchez-la pour la modifier. Vos clients voient ce plan quand ils réservent.</p><div class="edit">${plan(rows, (r) => ({ cls: r.active ? '' : 'hidden', label: r.no == null ? r.label : `Table ${r.no}, ${r.seats} places` }))}</div>`);
  const svg = $('.plan'), of = (g) => rows.find((r) => r.id == g.dataset.id), open = (r) => edit(r.no == null ? 'floor_mark' : 'floor_plan', r);
  const spot = () => { // the emptiest place in the room
    let best = { d: -1 }; for (let y = 20; y < 90; y += 5) for (let x = 14; x < 90; x += 4) { const d = Math.min(99, ...rows.map((r) => Math.hypot(r.x - x, r.y - y))); if (d > best.d) best = { x, y, d }; } return { x: best.x, y: best.y };
  };
  $('#addt').onclick = () => edit('floor_plan', null, { no: Math.max(0, ...tabs.map((r) => r.no)) + 1, seats: 4 }, spot()); $('#addm').onclick = () => edit('floor_mark', null, {}, spot());
  $('#qr').onclick = (e) => act(e.target, () => printQR(tabs));
  const put = (g, r, x, y) => { r.x = Math.round(Math.min(94, Math.max(6, x))); r.y = Math.round(Math.min(95, Math.max(5, y))); g.setAttribute('transform', `translate(${r.x} ${r.y})`); };
  const keep = async (r) => { try { await db.save('floor_plan', { id: r.id, x: r.x, y: r.y }); } catch (x) { toast(say(x)); await floor(); } };
  svg.onpointerdown = (e) => {
    const g = e.target.closest('.spot'); if (!g) return; const r = of(g), k = 100 / svg.getBoundingClientRect().width, x0 = r.x, y0 = r.y; let moved = false; svg.setPointerCapture(e.pointerId);
    svg.onpointermove = (m) => { const dx = m.clientX - e.clientX, dy = m.clientY - e.clientY; if (!moved && Math.hypot(dx, dy) < 6) return; moved = true; g.classList.add('drag'); put(g, r, +x0 + dx * k, +y0 + dy * k); };
    svg.onpointerup = svg.onpointercancel = (u) => { svg.onpointermove = svg.onpointerup = svg.onpointercancel = null; g.classList.remove('drag'); if (moved) keep(r); else if (u.type === 'pointerup') open(r); };
  };
  svg.onkeydown = (e) => { const g = e.target.closest('.spot'), d = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key]; if (!g) return; if (d) { e.preventDefault(); const r = of(g); put(g, r, +r.x + d[0], +r.y + d[1]); clearTimeout(g.t); g.t = setTimeout(() => keep(r), 500); } else if (e.key === 'Enter') open(of(g)); };
}
async function printQR(tabs) {
  const { catQR } = await import('./qr.js'); $('#print').innerHTML = (await Promise.all(tabs.sort((a, b) => a.no - b.no).map(async (r) => `<div>${await catQR(`${location.origin}/?table=${r.no}`)}<h2>Table ${r.no}</h2><p>Scannez, commandez, on arrive.</p></div>`))).join('');
  await document.fonts.load('40px Lalezar'); print();
}
async function table(t) {
  const F = FORMS[t], rows = await db.list(t, F.order);
  main(`<header><h1>${F.title}</h1><button class="b pri" id="new">Ajouter</button></header><div class="rows">${rows.map((r, i) => { const [im, a, b] = F.row(r, rows); return `<article>${im ? `<img src="${esc(im)}" alt="" loading="lazy">` : ''}<div><b>${esc(a)}</b><small>${esc(b)}</small></div><button class="b tog ${r[F.flag] ? 'on' : ''}" data-k="flag" data-i="${i}" aria-pressed="${!!r[F.flag]}">${r[F.flag] ? F.on : F.off}</button><span>${F.guests ? `<button class="b" data-k="guests" data-i="${i}">Inscrits</button>` : ''}${F.share ? `<button class="b" data-k="share" data-i="${i}">Partager</button>` : ''}<button class="b" data-k="edit" data-i="${i}">Modifier</button></span></article>`; }).join('') || '<p>Rien pour le moment.</p>'}</div>`);
  $('#new').onclick = () => edit(t, null);
  $('.rows').onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; const r = rows[b.dataset.i]; ({ edit: () => edit(t, r), flag: () => act(b, async () => { await db.save(t, { id: r.id, [F.flag]: !r[F.flag] }); await table(t); }), share: () => act(b, () => shareIt(F.share(r))), guests: () => act(b, () => guests(r)) })[b.dataset.k](); };
}
async function shareIt(o) { const { share } = await import('./share.js'); if ((await share(o)) === 'saved') toast('Image enregistrée et lien copié. Publiez-la sur Instagram.'); }
async function guests(ev) { const g = (await db.list('event_guests')).filter((x) => x.event_id === ev.id); modal(`<h2>${esc(ev.title)}</h2><div class="rows">${g.map((x) => `<article><div><b>${esc(x.name)}</b><small>${esc(x.phone) || 'sans numéro'}</small></div>${wa(x.phone, `Bonjour ${x.name}, on vous attend pour ${ev.title}, ${when(ev.starts_at)}. Garfield Coffee Shop`)}</article>`).join('') || '<p>Pas encore d’inscrits.</p>'}</div>`); }
async function act(btn, fn) { btn.disabled = true; try { await fn(); } catch (e) { toast(say(e)); } finally { btn.disabled = false; } }
const local = (d) => { const x = new Date(d || Date.now() + 864e5); return new Date(x - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
function edit(t, r, def, place) {
  const F = FORMS[t], back = () => (F.view || table)(t), to = F.t || t, v = r || { sort: 100, capacity: 0, weight: 10, win: true, [F.flag]: true, ...def };
  const input = ([k, l, ty, o]) => { const q = `name="${k}" ${o === 1 ? 'required' : ''}`, x = esc(v[k] ?? ''); return ty === 'check' ? `<label class="chk"><input type="checkbox" name="${k}" ${v[k] ? 'checked' : ''}> ${l}</label>` : `<label>${l}${ty === 'select' ? `<select ${q}>${Object.entries(o).map(([a, b]) => `<option value="${a}" ${a === (v[k] ?? '') ? 'selected' : ''}>${b}</option>`).join('')}</select>` : ty === 'area' ? `<textarea ${q} maxlength="800">${x}</textarea>` : ty === 'file' ? `${v[k] && v.kind !== 'video' ? `<img class="prev" src="${x}" alt="">` : ''}<input type="file" name="${k}" accept="image/*${t === 'gallery' ? ',video/mp4,video/webm' : ''}" ${o === 1 && !v[k] ? 'required' : ''}>` : ty === 'date' ? `<input type="datetime-local" ${q} value="${local(v[k])}">` : `<input type="${ty === 'text' ? 'text' : 'number'}" ${q} ${ty === 'number' ? 'step="0.1" min="0"' : ty === 'int' ? 'step="1" min="0"' : 'maxlength="120"'} value="${x}">`}</label>`; };
  modal(`<h2>${r ? 'Modifier' : 'Ajouter'}</h2><form>${F.f.map(input).join('')}<p class="err" role="alert"></p><div class="foot">${r ? '<button type="button" class="b bad" id="del">Supprimer</button>' : ''}<button class="b pri">Enregistrer</button></div></form>`);
  const form = $('form', dlg);
  form.onsubmit = async (e) => {
    e.preventDefault(); const b = $('.pri', form); b.disabled = true; b.textContent = 'Envoi…'; $('.err', form).textContent = '';
    try {
      const row = r ? { id: r.id } : { ...place };
      for (const [k, , ty] of F.f) { const el = form.elements[k]; if (ty === 'file') { const f = el.files[0]; if (f) { row[k] = await db.upload(await shrink(f)); if (t === 'gallery') row.kind = f.type.startsWith('video/') ? 'video' : 'image'; } } else row[k] = ty === 'check' ? el.checked : ty === 'number' || ty === 'int' ? Number(el.value) : ty === 'date' ? new Date(el.value).toISOString() : el.value.trim(); }
      await db.save(to, row); dlg.close(); toast('Enregistré.'); await back();
    } catch (x) { $('.err', form).textContent = say(x); } finally { b.disabled = false; b.textContent = 'Enregistrer'; }
  };
  if (r) $('#del').onclick = (e) => confirm(F.gone || 'Supprimer définitivement ?') && act(e.target, async () => { await db.del(to, r.id); dlg.close(); await back(); });
}

/* ---------- Orders ---------- */
const NEXT = { new: ['preparing', 'Préparer'], preparing: ['ready', 'Prête'], ready: ['done', 'Servie et payée'] }, COL = { new: 'Nouvelles', preparing: 'En préparation', ready: 'Prêtes' };
let sound;
function beep() { try { sound ||= new AudioContext(); [880, 1175].forEach((f, i) => { const o = sound.createOscillator(), g = sound.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.25, sound.currentTime + i * 0.18); g.gain.exponentialRampToValueAtTime(0.001, sound.currentTime + i * 0.18 + 0.4); o.connect(g).connect(sound.destination); o.start(sound.currentTime + i * 0.18); o.stop(sound.currentTime + i * 0.18 + 0.45); }); } catch { /* no audio */ } }
// Runs on every screen so a new order rings even while editing the menu.
async function poll() {
  clearTimeout(timer);
  try {
    const all = await db.list('orders', 'created_at', false, 100), open = all.filter((o) => NEXT[o.status]), fresh = open.filter((o) => o.status === 'new');
    if (seen && fresh.some((o) => !seen.has(o.id))) { beep(); toast('Nouvelle commande !'); }
    seen = new Set(fresh.map((o) => o.id)); document.title = (fresh.length ? `(${fresh.length}) ` : '') + 'Garfield | Espace équipe'; const n = $('#nnew'); if (n) n.textContent = fresh.length || '';
    if (view === 'orders') orders(open, all);
  } catch (e) { if (view === 'orders' && !$('.cols')) main(`<h1>Commandes</h1><p>${esc(say(e))}</p>`); }
  if (role) timer = setTimeout(poll, 7000);
}
function orders(open, all) {
  const done = all.filter((o) => o.status === 'done' && day(o.created_at) === day(Date.now()));
  main(`<header><h1>Commandes</h1><p>Aujourd'hui : <b>${done.length}</b> servies, <b>${dt(done.reduce((s, o) => s + Number(o.total), 0))}</b></p></header><div class="cols">${Object.entries(COL).map(([s, l]) => `<section class="s-${s}"><h2>${l} <b>${open.filter((o) => o.status === s).length}</b></h2>${open.filter((o) => o.status === s).reverse().map((o) => `<article><div class="oh"><b>#${o.num}</b><strong>${o.kind === 'table' ? (o.table_no ? 'Table ' + o.table_no : 'Sur place, au nom') : 'À emporter'}</strong><small>${Math.max(0, Math.round((Date.now() - new Date(o.created_at)) / 6e4))} min</small></div><ul>${o.items.map((i) => `<li><b>${i.qty}×</b> ${esc(i.name)}</li>`).join('')}</ul>${o.note ? `<p class="note">${esc(o.note)}</p>` : ''}<p>${esc(o.name)} · ${o.phone ? `<a href="tel:${esc(o.phone)}">${esc(o.phone)}</a> · ` : ''} <b>${dt(o.total)}</b></p><div class="foot"><button class="b" data-id="${o.id}" data-s="cancelled">Annuler</button><button class="b pri" data-id="${o.id}" data-s="${NEXT[s][0]}">${NEXT[s][1]}</button></div></article>`).join('') || '<p class="mute">Vide</p>'}</section>`).join('')}</div>`);
  $('.cols').onclick = (e) => { const b = e.target.closest('[data-s]'); if (b && (b.dataset.s !== 'cancelled' || confirm('Annuler cette commande ?'))) act(b, async () => { await db.save('orders', { id: b.dataset.id, status: b.dataset.s }); await poll(); }); };
}

/* ---------- Other screens ---------- */
const ST = { new: 'À confirmer', confirmed: 'Confirmée', done: 'Venue', cancelled: 'Annulée' };
async function books() {
  const live = (r) => ['new', 'confirmed'].includes(r.status);
  const rows = (await db.list('reservations', 'at', false, 300)).filter((r) => new Date(r.at) > Date.now() - 864e5).reverse();
  main(`<header><h1>Réservations</h1></header><div class="rows">${rows.map((r) => `<article class="r-${r.status}"><div><b>${when(r.at)} · ${r.people} pers.${r.table_no ? ` · Table ${r.table_no}` : ''}</b>${live(r) && r.table_no && rows.some((o) => o !== r && live(o) && o.table_no === r.table_no && Math.abs(new Date(o.at) - new Date(r.at)) < 54e5) ? '<strong class="err">Table réservée deux fois à cette heure</strong>' : ''}<small>${esc(r.name)} · ${esc(r.phone) || 'sans numéro'}${r.note ? ' · ' + esc(r.note) : ''}</small></div><select data-id="${r.id}" aria-label="Statut">${Object.entries(ST).map(([k, l]) => `<option value="${k}" ${k === r.status ? 'selected' : ''}>${l}</option>`).join('')}</select><span>${wa(r.phone, `Bonjour ${r.name}, votre table${r.table_no ? ` n° ${r.table_no}` : ''} pour ${r.people} chez Garfield Coffee Shop est confirmée : ${when(r.at)}. À bientôt !`)}</span></article>`).join('') || '<p>Aucune réservation à venir.</p>'}</div>`);
  $('.rows').onchange = (e) => act(e.target, async () => { await db.save('reservations', { id: e.target.dataset.id, status: e.target.value }); toast('Statut mis à jour.'); await books(); });
}
async function scan() {
  main(`<header><h1>Scanner une carte</h1></header><div class="scan"><div class="cam"><video playsinline muted></video><p>Placez le QR du client devant la caméra</p></div><div id="res"></div></div>`);
  const v = $('video'), { default: jsQR } = await import('jsqr'); let on = true, stream, last = '', lastAt = 0;
  stopCam = () => { on = false; stream?.getTracks().forEach((k) => k.stop()); };
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); } catch { $('.cam')?.replaceChildren(Object.assign(document.createElement('p'), { textContent: 'Caméra indisponible. Autorisez-la, ou cherchez le client par son numéro dans Clients.' })); return; }
  if (!on) return stopCam(); v.srcObject = stream; await v.play().catch(() => {}); const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  const tick = async () => {
    if (!on) return;
    if (v.videoWidth) { const k = Math.min(1, 640 / v.videoWidth); c.width = v.videoWidth * k; c.height = v.videoHeight * k; x.drawImage(v, 0, 0, c.width, c.height); const q = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height)?.data; if (q?.startsWith('GF:') && (q !== last || Date.now() - lastAt > 15e3)) { last = q; lastAt = Date.now(); navigator.vibrate?.(80); await client(q.slice(3), $('#res')); } }
    setTimeout(tick, 160);
  }; tick();
}
async function client(id, box) {
  let c; try { c = await db.rpc('get_card', { p_id: id }); if (!c) throw new Error('no_card'); } catch (e) { box.innerHTML = `<p class="err">${esc(say(e))}</p>`; return; }
  const draw = () => {
    box.innerHTML = `<div class="client"><h2>${esc(c.name)}</h2><p class="big">${c.stamps}/${c.need} <small>tampons</small></p><p>${c.total} boissons au total, ${c.gifts} offertes</p><div class="foot">${[1, 2, 3, 4, 5].map((n) => `<button class="b pri" data-n="${n}">+${n}</button>`).join('')}</div>${c.stamps >= c.need ? '<button class="b gift" data-gift>Offrir la boisson gratuite</button>' : ''}${c.wins.map((w) => `<button class="b gift" data-win="${w.id}">Lot gagné : ${esc(w.label)} (remettre)</button>`).join('')}</div>`;
    $('.client', box).onclick = (e) => { const b = e.target.closest('button'); if (!b) return; act(b, async () => { c = b.dataset.n ? await db.rpc('stamp_card', { p_id: id, p_n: +b.dataset.n }) : 'gift' in b.dataset ? await db.rpc('redeem_card', { p_id: id }) : await db.rpc('use_win', { p_win: +b.dataset.win }); toast(b.dataset.n ? 'Tampon ajouté.' : 'Cadeau remis.'); draw(); }); };
  }; draw();
}
async function clients() {
  const all = await db.list('cards', 'total', false); // shortcut: search covers the 1000 best customers, page it past that
  main(`<header><h1>Clients</h1><p><b>${all.length}</b> cartes</p></header><input id="q" type="search" placeholder="Nom ou numéro" aria-label="Chercher un client"><div class="rows"></div>`);
  const draw = () => { const q = $('#q').value.toLowerCase().trim(); $('.rows').innerHTML = all.filter((c) => (c.name + c.phone).toLowerCase().includes(q)).slice(0, 60).map((c) => `<article><div><b>${esc(c.name)}</b><small>${esc(c.phone)} · ${c.stamps} tampons · ${c.total} boissons</small></div><span><button class="b pri" data-id="${c.id}">Ouvrir</button>${wa(c.phone, `Bonjour ${c.name}, voici votre carte fidélité Garfield : ${location.origin}/?card=${c.id}`)}${role === 'admin' ? `<button class="b bad" data-del="${c.id}">Supprimer</button>` : ''}</span></article>`).join('') || '<p>Aucun client trouvé.</p>'; };
  $('#q').oninput = draw; draw(); $('.rows').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.id) { modal('<div id="cl"></div>'); client(b.dataset.id, $('#cl')); } else if (confirm('Supprimer cette carte et ses tampons ?')) act(b, async () => { await db.del('cards', b.dataset.del); await clients(); }); };
}
async function reviews() {
  const rows = await db.list('reviews', 'created_at', false, 300);
  main(`<header><h1>Avis</h1><p><b>${rows.filter((r) => !r.approved).length}</b> à valider</p></header><div class="rows">${rows.map((r, i) => `<article><div><b>${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)} ${esc(r.name)}</b><small>${esc(r.comment)}</small></div><button class="b tog ${r.approved ? 'on' : ''}" data-k="ok" data-i="${i}" aria-pressed="${r.approved}">${r.approved ? 'Publié' : 'En attente'}</button><span><button class="b" data-k="share" data-i="${i}">Partager</button><button class="b bad" data-k="del" data-i="${i}">Supprimer</button></span></article>`).join('') || '<p>Pas encore d’avis.</p>'}</div>`);
  $('.rows').onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; const r = rows[b.dataset.i]; act(b, async () => { if (b.dataset.k === 'share') return shareIt({ title: '★'.repeat(r.rating), sub: `${r.comment} (${r.name})` }); if (b.dataset.k === 'del') { if (!confirm('Supprimer cet avis ?')) return; await db.del('reviews', r.id); } else await db.save('reviews', { id: r.id, approved: !r.approved }); await reviews(); }); };
}
async function stats() {
  const all = (await db.list('orders', 'created_at', false)).filter((o) => o.status === 'done' && Date.now() - new Date(o.created_at) < 30 * 864e5), cards = await db.list('cards', 'total', false), top = {}; // shortcut: last 1000 orders, move the sums to SQL past that
  const sum = (d) => all.filter((o) => Date.now() - new Date(o.created_at) < d * 864e5).reduce((s, o) => s + Number(o.total), 0); all.forEach((o) => o.items.forEach((i) => (top[i.name] = (top[i.name] || 0) + i.qty)));
  main(`<header><h1>Bilan</h1><p>Commandes en ligne servies</p></header><div class="nums"><p><b>${dt(sum(7))}</b>7 derniers jours</p><p><b>${dt(sum(30))}</b>30 derniers jours</p><p><b>${dt(all.length ? sum(30) / all.length : 0)}</b>panier moyen</p><p><b>${cards.length}</b>cartes fidélité</p></div><h2>Les plus commandés</h2><ol class="top">${Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([n, q]) => `<li>${esc(n)} <b>${q}</b></li>`).join('') || '<p>Pas encore de ventes.</p>'}</ol>`);
}
async function team() {
  const rows = await db.rpc('team'); main(`<header><h1>Équipe</h1></header><p>Créez le compte dans Supabase &gt; Authentication &gt; Users, puis donnez-lui un rôle ici. « Équipe » voit commandes, réservations et cartes. « Patron » gère tout.</p><form class="inl"><input name="e" type="email" required placeholder="E-mail" aria-label="E-mail"><select name="r" aria-label="Rôle"><option value="staff">Équipe</option><option value="admin">Patron</option></select><button class="b pri">Donner l'accès</button></form><div class="rows">${rows.map((r) => `<article><div><b>${esc(r.email)}</b><small>${r.role === 'admin' ? 'Patron' : 'Équipe'}</small></div><button class="b bad" data-e="${esc(r.email)}">Retirer</button></article>`).join('')}</div>`);
  $('.inl').onsubmit = (e) => { e.preventDefault(); const f = e.target; act($('button', f), async () => { await db.rpc('set_team', { p_email: f.e.value, p_role: f.r.value }); await team(); }); };
  $('.rows').onclick = (e) => { const b = e.target.closest('[data-e]'); if (b && confirm('Retirer cet accès ?')) act(b, async () => { await db.rpc('set_team', { p_email: b.dataset.e, p_role: null }); await team(); }); };
}
const SET = [['phone', 'Téléphone', 'tel'], ['whatsapp', 'WhatsApp', 'tel'], ['email', 'E-mail', 'email'], ['address', 'Adresse', 'text'], ['open', 'Ouverture', 'time'], ['close', 'Fermeture', 'time'], ['instagram', 'Lien Instagram', 'url'], ['facebook', 'Lien Facebook', 'url'], ['google_url', 'Lien des avis Google', 'url'], ['map_query', 'Position (latitude,longitude)', 'text'], ['stamps_needed', 'Tampons pour une boisson offerte', 'number'], ['seats', 'Places pour les grands groupes (sans table choisie)', 'number'], ['orders_open', 'Commandes en ligne ouvertes', 'check'], ['prices_final', 'Prix confirmés (cache la mention « indicatifs »)', 'check']];
async function settings() {
  const s = Object.fromEntries((await db.list('settings', 'key')).map((r) => [r.key, r.value]));
  main(`<header><h1>Réglages</h1><a class="b" href="/affiche.html" target="_blank">Affiche A4 avec QR</a></header><form class="set">${SET.map(([k, l, ty]) => (ty === 'check' ? `<label class="chk"><input type="checkbox" name="${k}" ${s[k] === '1' ? 'checked' : ''}> ${l}</label>` : `<label>${l}<input name="${k}" type="${ty}" ${ty === 'number' ? 'min="1" max="200" required' : ty === 'time' ? 'required' : ''} value="${esc(s[k])}"></label>`)).join('')}<button class="b pri">Enregistrer</button></form>`);
  $('.set').onsubmit = (e) => { e.preventDefault(); const f = e.target; act($('.pri', f), async () => { for (const [k, , ty] of SET) { const v = ty === 'check' ? (f.elements[k].checked ? '1' : '0') : f.elements[k].value.trim(); if (v !== s[k]) { await db.save('settings', { key: k, value: v }, 'key'); s[k] = v; } } toast('Réglages enregistrés.'); }); };
}

/* ---------- Shell ---------- */
const NAV = [['orders', 'Commandes', null], ['books', 'Réservations', books], ['scan', 'Scanner', scan], ['clients', 'Clients', clients], ['stats', 'Bilan', stats, 1], ['floor', 'Plan de salle', floor, 1], ['menu_items', 'Menu', () => table('menu_items'), 1], ['events', 'Événements', () => table('events'), 1], ['gallery', 'Photos', () => table('gallery'), 1], ['reviews', 'Avis', reviews, 1], ['prizes', 'Roue', () => table('prizes'), 1], ['team', 'Équipe', team, 1], ['settings', 'Réglages', settings, 1]];
const main = (h) => { $('main').innerHTML = h; };
async function go(v) {
  stopCam?.(); stopCam = null; view = v; $$('nav button').forEach((b) => b.setAttribute('aria-current', b.dataset.v === v)); $(`nav [data-v=${v}]`)?.scrollIntoView({ inline: 'center', block: 'nearest' }); main('<p class="mute">Chargement…</p>');
  try { v === 'orders' ? await poll() : await NAV.find((n) => n[0] === v)[2](); } catch (e) { if (view === v) main(`<p class="err">${esc(say(e))}</p>`); }
}
function shell() {
  $('#app').className = 'in'; $('#app').innerHTML = `<nav><a href="/" class="logo"><img src="/img/logo.jpg" alt="Voir le site"></a>${NAV.filter((n) => !n[3] || role === 'admin').map(([v, l]) => `<button data-v="${v}">${l}${v === 'orders' ? ' <b id="nnew"></b>' : ''}</button>`).join('')}<button id="out">Quitter</button></nav><main></main>`;
  $('nav').onclick = async (e) => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'out') { clearTimeout(timer); role = null; stopCam?.(); await db.logout(); login(); } else go(b.dataset.v); }; go('orders');
}
function login(m = '') {
  $('#app').className = ''; $('#app').innerHTML = `<form class="login"><img src="/img/logo.jpg" alt=""><h1>Espace équipe</h1><label>E-mail<input name="e" type="email" required autocomplete="username"></label><label>Mot de passe<input name="p" type="password" required autocomplete="current-password"></label><p class="err" role="alert">${esc(m)}</p><button class="b pri">Entrer</button><a href="/admin.html?demo">Voir la démo</a></form>`;
  $('.login').onsubmit = async (e) => { e.preventDefault(); const f = e.target, b = $('button', f); b.disabled = true; try { await db.login(f.e.value, f.p.value); await enter(); } catch (x) { $('.err', f).textContent = say(x); b.disabled = false; } };
}
async function enter() { role = await db.rpc('my_role'); if (!role) { await db.logout(); return login("Ce compte n'a pas encore accès. Demandez au patron de l'ajouter."); } shell(); }
db = DEMO ? (await import('./demo-admin.js')).demo : await live();
try { (await db.session()) ? await enter() : login(); } catch (e) { login(say(e)); }
