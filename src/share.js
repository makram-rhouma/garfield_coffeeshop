// Draws a 1080x1920 story in the shop's colours and hands it to the phone's share sheet (Instagram, Facebook, WhatsApp...).
const img = (src) => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = src; });
function lines(x, text, max) { const out = ['']; for (const w of text.split(/\s+/)) { const next = (out.at(-1) + ' ' + w).trim(); if (x.measureText(next).width > max && out.at(-1)) out.push(w); else out[out.length - 1] = next; } return out; }

export async function story({ title, sub = '', image, kicker = 'garfield_coffeeshop' }) {
  await Promise.all([document.fonts.load('80px Lalezar', title), document.fonts.load('40px "Rubik Variable"', sub)]);
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const x = c.getContext('2d');
  const tones = ['#0f5a46', '#0c5040', '#126650', '#0d5542', '#0b4b3b']; x.fillStyle = '#083a2d'; x.fillRect(0, 0, 1080, 1920);
  for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) { x.fillStyle = tones[(i * 3 + j * 2) % 5]; x.fillRect(i * 90 + 3, j * 240 + 3, 84, 234); }
  for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? '#fff1d6' : '#f47b20'; x.fillRect(i * 90, 0, 90, 150); x.beginPath(); x.arc(i * 90 + 45, 150, 45, 0, Math.PI); x.fill(); }
  const g = x.createRadialGradient(540, 820, 60, 540, 820, 620); g.addColorStop(0, '#ffa93dcc'); g.addColorStop(1, '#ffa93d00'); x.fillStyle = g; x.fillRect(0, 200, 1080, 1240);
  const pic = await img(image || '/img/cat.webp').catch(() => img('/img/cat.webp')), cut = !image || image.includes('/img/menu/');
  if (cut) x.drawImage(pic, 140, 330, 800, 800 * (pic.height / pic.width));
  else { const s = Math.max(840 / pic.width, 840 / pic.height), w = 840 / s, h = 840 / s; x.save(); x.beginPath(); x.roundRect(120, 300, 840, 840, 48); x.clip(); x.drawImage(pic, (pic.width - w) / 2, (pic.height - h) / 2, w, h, 120, 300, 840, 840); x.restore(); }
  x.textAlign = 'center'; x.direction = /[\u0600-\u06ff]/.test(title) ? 'rtl' : 'ltr'; x.fillStyle = '#fff1d6'; x.font = '132px Lalezar';
  let y = 1300; for (const l of lines(x, title, 960).slice(0, 3)) { x.fillText(l, 540, y); y += 122; }
  x.font = '500 44px "Rubik Variable"'; for (const l of lines(x, sub, 900).slice(0, 4)) { x.fillText(l, 540, y - 30); y += 60; }
  x.fillStyle = '#f47b20'; x.beginPath(); x.roundRect(230, 1760, 620, 92, 24); x.fill(); x.fillStyle = '#06291f'; x.direction = 'ltr'; x.font = '700 42px "Rubik Variable"'; x.fillText('@' + kicker, 540, 1821);
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92));
}
// Returns 'shared', 'saved' (no share sheet: image downloaded, link copied) or 'cancelled'.
export async function share(o) {
  const file = new File([await story(o)], 'garfield-story.jpg', { type: 'image/jpeg' }), url = o.url || location.origin;
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: o.title, text: `${o.title} ${url}` }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'cancelled'; } }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000);
  await navigator.clipboard?.writeText(url).catch(() => {}); return 'saved';
}
