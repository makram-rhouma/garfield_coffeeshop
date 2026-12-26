// /admin.html?demo : invented people and orders, held in memory only, to show the admin without a database.
import { SEED } from './seed.js';
const ago = (m) => new Date(Date.now() - m * 6e4).toISOString(), inn = (h) => new Date(Date.now() + h * 36e5).toISOString();
const it = (...a) => a.map(([id, qty]) => { const m = SEED.menu_items.find((x) => x.id === id); return { id, name: m.name, price: m.price, qty }; });
const ord = (num, name, kind, table_no, items, status, m, note = '') => ({ id: 'o' + num, num, name, phone: '20 000 0' + num, kind, table_no, items, total: items.reduce((s, i) => s + i.price * i.qty, 0), status, created_at: ago(m), note });
const DB = {
  ...structuredClone(SEED), settings: Object.entries(SEED.settings).map(([key, value]) => ({ key, value })),
  prizes: structuredClone(SEED.prizes),
  events: [{ id: 1, title: 'Game Night', descr: 'Jeux de société, matcha et bonne humeur.', starts_at: inn(76), image: '/img/photos/neon.webp', capacity: 24, joined: 2, published: true }],
  event_guests: [{ id: 1, event_id: 1, name: 'Exemple A', phone: '20 000 001' }, { id: 2, event_id: 1, name: 'Exemple B', phone: '20 000 002' }],
  reviews: [{ id: 1, name: 'Exemple A', rating: 5, comment: 'Exemple d’avis en attente de validation.', approved: false, created_at: ago(90) }],
  orders: [ord(24, 'Exemple A', 'table', 4, it([5, 2], [19, 1]), 'new', 2, 'Sans sucre'), ord(23, 'Exemple B', 'pickup', null, it([12, 1], [20, 2]), 'preparing', 9), ord(22, 'Exemple C', 'table', 7, it([10, 1], [18, 1]), 'ready', 15), ord(21, 'Exemple D', 'table', 2, it([6, 2], [21, 1]), 'done', 60), ord(20, 'Exemple E', 'pickup', null, it([1, 3]), 'done', 130)],
  reservations: [{ id: 'r1', name: 'Exemple A', phone: '20 000 001', at: inn(5), people: 4, table_no: 5, note: 'Près du chat', status: 'new' }, { id: 'r2', name: 'Exemple B', phone: '20 000 002', at: inn(27), people: 2, table_no: 3, note: '', status: 'confirmed' }],
  cards: [{ id: 'c1', name: 'Exemple A', phone: '20000001', stamps: 7, total: 25, gifts: 2, created_at: ago(9999) }, { id: 'c2', name: 'Exemple B', phone: '20000002', stamps: 9, total: 9, gifts: 0, created_at: ago(5000) }],
  wins: [],
};
const card = (id) => { const c = DB.cards.find((x) => x.id === id); if (!c) throw new Error('no_card'); return { ...c, need: 9, wins: DB.wins }; };
const RPC = {
  my_role: () => 'admin', team: () => [{ user_id: 'u', email: 'patron@exemple.com', role: 'admin' }], set_team: () => null, use_win: () => card('c1'), get_card: (a) => card(a.p_id),
  stamp_card: (a) => { const c = DB.cards.find((x) => x.id === a.p_id); c.stamps += a.p_n; c.total += a.p_n; return card(c.id); }, redeem_card: (a) => { const c = DB.cards.find((x) => x.id === a.p_id); if (c.stamps < 9) throw new Error('not_ready'); c.stamps -= 9; c.gifts++; return card(c.id); },
};
export const demo = {
  login: async () => {}, logout: async () => {}, session: async () => true, rpc: async (f, a) => RPC[f](a), list: async (t) => structuredClone(DB[t]), upload: async (f) => URL.createObjectURL(f),
  save: async (t, row, key = 'id') => { const old = DB[t].find((r) => r[key] === row[key]); if (old) Object.assign(old, row); else DB[t].push({ id: Date.now(), ...row }); }, del: async (t, id) => { DB[t] = DB[t].filter((r) => r.id !== id); },
};
