import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, as } from './db.js';
const ADMIN = '00000000-0000-0000-0000-00000000000a', STAFF = '00000000-0000-0000-0000-00000000000b', RANDO = '00000000-0000-0000-0000-00000000000c';
let db;
const anon = (sql, p) => as(db, 'anon', '', async (t) => (await t.query(sql, p)).rows);
const user = (uid, sql, p) => as(db, 'authenticated', uid, async (t) => (await t.query(sql, p)).rows);
const order = (items, o = {}) => anon('select place_order($1,$2,$3,$4,$5,$6) r', [o.name ?? 'Sami', o.phone ?? '20123456', o.kind ?? 'table', o.table === undefined ? 3 : o.table, '', JSON.stringify(items)]).then((r) => r[0].r);
const tomorrow = () => new Date(Date.now() + 864e5).toISOString().slice(0, 10);
const book = (phone, people, time = '18:00', table = null) => anon('select book_table($1,$2,$3,$4,$5,$6,$7)', ['Sami', phone, tomorrow(), time, people, '', table]);
const taken = async (time) => (await anon('select taken_tables($1,$2) r', [tomorrow(), time]))[0].r;
before(async () => { db = await freshDb(); await db.exec(`insert into auth.users values ('${ADMIN}','a@x.tn'),('${STAFF}','s@x.tn'),('${RANDO}','r@x.tn'); insert into staff values ('${ADMIN}','admin'),('${STAFF}','staff')`); });

test('seed is not duplicated by a second run', async () => { assert.equal((await db.query('select count(*)::int n from menu_items')).rows[0].n, 22); });
test('order total comes from the database, not the browser', async () => {
  const r = await order([{ id: 1, qty: 2, price: 0 }, { id: 5, qty: 1 }]); assert.equal(Number(r.total), 11.5); assert.equal(r.status, 'new');
  assert.equal((await anon('select get_order($1) r', [r.id]))[0].r.num, r.num);
});
test('bad orders are refused', async () => {
  for (const [items, o, err] of [[[{ id: 999, qty: 1 }], {}, /unavailable/], [[{ id: 1, qty: -5 }], {}, /unavailable/], [[{ id: 1, qty: 1 }, { id: 2, qty: 99 }], {}, /unavailable/], [[], {}, /bad_items/], [[{ id: 1, qty: 1 }], { table: 99 }, /bad_table/], [[{ id: 1, qty: 1 }], { phone: '12' }, /bad_phone/], [[{ id: 1, qty: 1 }], { name: ' ' }, /bad_name/]]) await assert.rejects(order(items, o), err);
});
test('one phone cannot flood the kitchen', async () => { for (let i = 0; i < 3; i++) await order([{ id: 1, qty: 1 }], { phone: '+216 55 000 111' }); await assert.rejects(order([{ id: 1, qty: 1 }], { phone: '55000111' }), /too_many/); });
test('phone and table number are optional, with a limit on anonymous orders', async () => {
  const free = (table) => order([{ id: 1, qty: 1 }], { phone: '', table });
  for (let i = 0; i < 8; i++) await free(null); await assert.rejects(free(null), /need_phone/); await free(7);
  const t = async (sql, p) => anon(sql, p); await t('select book_table($1,$2,$3,$4,$5,$6,$7)', ['Sami', '', tomorrow(), '08:00', 2, '', 1]); assert.deepEqual(await taken('08:00'), [1]);
  await assert.rejects(anon("select create_card('Sami','')"), /bad_phone/);
});
test('visitors cannot read or change private data', async () => {
  for (const t of ['cards', 'orders', 'reservations', 'event_guests', 'wins', 'staff']) await assert.rejects(anon(`select * from ${t}`), /permission denied/, t);
  await assert.rejects(anon('select weight from prizes'), /permission denied/);
  await assert.rejects(anon('update menu_items set price = 0'), /permission denied/);
  await assert.rejects(anon('select stamp_card(gen_random_uuid(), 1)'), /permission denied/);
});
test('a signed-up stranger is not staff', async () => {
  assert.equal((await user(RANDO, 'select * from orders')).length, 0);
  await user(RANDO, 'update menu_items set price = 0'); assert.ok(Number((await db.query('select min(price) p from menu_items')).rows[0].p) > 0);
  await assert.rejects(user(RANDO, 'select stamp_card(gen_random_uuid(), 1)'), /forbidden/);
  await assert.rejects(user(RANDO, 'select set_team($1,$2)', ['r@x.tn', 'admin']), /forbidden/);
  await assert.rejects(user(RANDO, `insert into staff values ('${RANDO}','admin')`), /permission denied/);
});
test('staff run orders but cannot edit the menu; admin can', async () => {
  assert.ok((await user(STAFF, "update orders set status = 'preparing' returning id")).length > 0);
  assert.equal((await user(STAFF, 'update menu_items set price = 1 returning id')).length, 0);
  assert.equal((await user(ADMIN, 'update menu_items set price = 3 where id = 1 returning id')).length, 1);
  await user(ADMIN, 'select set_team($1,$2)', ['r@x.tn', 'staff']); await user(ADMIN, 'select set_team($1,null)', ['r@x.tn']);
  await assert.rejects(user(ADMIN, 'select set_team($1,null)', ['a@x.tn']), /not_yourself/);
});
test('loyalty: stamp, cooldown, gift, wheel once a day', async () => {
  const id = (await anon("select create_card('Lina','98765432') id"))[0].id;
  await assert.rejects(anon("select create_card('X Y','+216 98 765 432')"), /card_exists/);
  await assert.rejects(anon('select spin_wheel($1)', [id]), /need_stamp/);
  await assert.rejects(user(STAFF, 'select redeem_card($1)', [id]), /not_ready/);
  await user(STAFF, 'select stamp_card($1,5)', [id]); await assert.rejects(user(STAFF, 'select stamp_card($1,1)', [id]), /cooldown/);
  await db.query("update cards set last_stamp = now() - interval '1 hour'"); await user(STAFF, 'select stamp_card($1,5)', [id]);
  const c = (await user(STAFF, 'select redeem_card($1) c', [id]))[0].c; assert.equal(c.stamps, 1); assert.equal(c.gifts, 1);
  await db.query('update prizes set weight = 0 where not win');
  const s = (await anon('select spin_wheel($1) s', [id]))[0].s; assert.equal(s.win, true); await assert.rejects(anon('select spin_wheel($1)', [id]), /already/);
  const w = (await anon('select get_card($1) c', [id]))[0].c.wins[0]; assert.equal(w.label, s.label);
  await user(STAFF, 'select use_win($1)', [w.id]); await assert.rejects(user(STAFF, 'select use_win($1)', [w.id]), /used/);
});
test('a table is held for 90 minutes and only for a group that fits', async () => {
  await book('23000001', 2, '12:00', 4); assert.deepEqual(await taken('12:00'), [4]);
  for (const t of ['10:31', '12:00', '13:29']) await assert.rejects(book('23000002', 2, t, 4), /taken/, t);
  await book('23000002', 4, '13:30', 4); await book('23000003', 2, '12:00', 5);
  await assert.rejects(book('23000004', 3, '12:00', 1), /small_table/); await assert.rejects(book('23000004', 2, '12:00', 99), /bad_table/); await assert.rejects(book('23000004', 2, '12:00'), /pick_table/);
  await user(STAFF, "update reservations set status = 'cancelled' where phone = '23000001'"); assert.deepEqual(await taken('11:00'), [5]);
});
test('only the admin draws the room, and hidden tables cannot be booked', async () => {
  await assert.rejects(anon('update floor_plan set seats = 9'), /permission denied/);
  assert.equal((await user(STAFF, 'update floor_plan set seats = 9 returning id')).length, 0);
  assert.equal((await user(ADMIN, 'update floor_plan set active = false where no = 10 returning id')).length, 1);
  assert.equal((await anon('select * from floor_plan where no = 10')).length, 0); await assert.rejects(book('23000005', 2, '12:00', 10), /bad_table/);
  await assert.rejects(user(ADMIN, 'insert into floor_plan (no, seats) values (1, 2)'), /floor_plan_no_key/); await assert.rejects(user(ADMIN, 'insert into floor_plan (no, seats) values (20, 0)'), /floor_plan_kind/);
});
test('groups bigger than any table stop at the seat count', async () => {
  await book('22000001', 20); await book('22000002', 20); await assert.rejects(book('22000003', 7), /full/); await book('22000003', 7, '21:00');
  await assert.rejects(anon("select book_table('Sami','22000009','2020-01-01','18:00',2,'')"), /bad_date/);
});
test('events respect capacity and one seat per phone', async () => {
  await user(ADMIN, "insert into events (title, starts_at, capacity) values ('Game night', now() + interval '2 days', 1)");
  const id = (await anon('select id from events'))[0].id;
  await anon('select join_event($1,$2,$3)', [id, 'Sami', '20000001']); await assert.rejects(anon('select join_event($1,$2,$3)', [id, 'Ines', '20000002']), /full/);
  await user(ADMIN, 'update events set capacity = 0'); await assert.rejects(anon('select join_event($1,$2,$3)', [id, 'Sami', '20000001']), /already/); for (const n of ['Ines', 'Ali']) await anon('select join_event($1,$2,$3)', [id, n, '']);
});
test('reviews wait for approval', async () => { await anon("select add_review('Sami',5,'Behi')"); assert.equal((await anon('select * from reviews')).length, 0); await user(ADMIN, 'update reviews set approved = true'); assert.equal((await anon('select * from reviews')).length, 1); });
