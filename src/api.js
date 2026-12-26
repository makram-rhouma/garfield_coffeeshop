import { SEED } from './seed.js';
export const SUPA = import.meta.env.VITE_SUPABASE_URL || 'https://emucdmmiazcwvduevgfi.supabase.co';
export const KEY = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_XpMUXvpodlFopI47mpNs4Q_3snMfp17'; // public by design, RLS protects the data

async function call(path, init = {}) {
  let r;
  try { r = await fetch(`${SUPA}/rest/v1/${path}`, { ...init, headers: { apikey: KEY, 'content-type': 'application/json' }, signal: AbortSignal.timeout(9000) }); } catch { throw new Error('offline'); }
  const body = await r.json().catch(() => null);
  if (!r.ok) throw Object.assign(new Error(body?.message || 'offline'), { code: body?.code });
  return body;
}
export const rpc = (fn, args) => call('rpc/' + fn, { method: 'POST', body: JSON.stringify(args) });

export async function load() {
  try {
    const [settings, menu_items, events, gallery, reviews, prizes, floor_plan] = await Promise.all(['settings?select=*', 'menu_items?select=*&order=sort',
      `events?select=*&order=starts_at&starts_at=gt.${new Date().toISOString()}`, 'gallery?select=*&order=sort', 'reviews?select=*&order=created_at.desc&limit=30', 'prizes?select=id,label,win&order=id'].map((p) => call(p)).concat(
      call('floor_plan?select=*&order=no').catch((e) => { if (e.code === 'PGRST205') return []; throw e; }))); // database set up before the room plan existed
    const d = { settings: { ...SEED.settings, ...Object.fromEntries(settings.map((s) => [s.key, s.value])) }, menu_items, events, gallery, reviews, prizes, floor_plan };
    localStorage.gfData = JSON.stringify(d); return d;
  } catch (e) {
    // PGRST205 / 42P01: schema.sql was never run, so this is the mock-up with example content.
    if (['PGRST205', '42P01'].includes(e.code) || !localStorage.gfData) return { ...SEED, demo: true };
    return { floor_plan: [], ...JSON.parse(localStorage.gfData) };
  }
}
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const dt = (n) => Number(n).toFixed(3).replace(/0{1,2}$/, '') + ' DT';
export const slots = (open) => { const o = []; for (let m = Math.ceil((+open.slice(0, 2) * 60 + +open.slice(3, 5)) / 30) * 30; m < 1440; m += 30) o.push(`${String((m / 60) | 0).padStart(2, 0)}:${m % 60 ? '30' : '00'}`); return o; };
export function openNow({ open, close }, now = new Date()) {
  const n = now.toLocaleTimeString('en-GB', { timeZone: 'Africa/Tunis', hour: '2-digit', minute: '2-digit' });
  return close > open ? n >= open && n < close : n >= open || n < close; // closes after midnight
}
