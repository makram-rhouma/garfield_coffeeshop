// Real Postgres in memory with the few Supabase pieces the schema relies on.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
export async function freshDb() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated;
    create schema auth; create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    create schema storage; create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id int, bucket_id text); alter table storage.objects enable row level security;
    grant usage on schema auth, storage to anon, authenticated; grant all on storage.objects to authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated; alter default privileges in schema public grant execute on functions to anon, authenticated;`);
  const sql = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
  await db.exec(sql); await db.exec(sql); // twice: re-running must be harmless
  return db;
}
export const as = (db, role, uid, fn) => db.transaction(async (t) => { await t.exec(`set local role ${role}; set local test.uid = '${uid || ''}'`); return fn(t); });
