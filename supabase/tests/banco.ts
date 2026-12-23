import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const pasta = new URL('../', import.meta.url)
export const lerSql = (caminho: string) => readFileSync(new URL(caminho, pasta), 'utf8')
export const migrations = readdirSync(new URL('migrations/', pasta)).filter((nome) => nome.endsWith('.sql')).sort()

/**
 * O mínimo do Supabase de que as migrations dependem. As permissões automáticas são as dos projetos
 * antigos, mais abertas: assim os testes provam que as migrations as retiram.
 */
const AMBIENTE_SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (
    id uuid primary key, email text unique, email_confirmed_at timestamptz, raw_user_meta_data jsonb
  );
  create function auth.uid() returns uuid language sql stable as $$
    select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
  $$;
  create schema storage;
  grant usage on schema storage to anon, authenticated, service_role;
  create table storage.buckets (
    id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant all on storage.objects to anon, authenticated, service_role;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
`

export type Linha = Record<string, unknown>

export interface Banco {
  executar(sql: string): Promise<unknown>
  consultar(sql: string, valores?: unknown[]): Promise<Linha[]>
  fechar(): Promise<void>
}

/** PostgreSQL de verdade, em memória, com as migrations aplicadas em ordem. `ate` limita quantas. */
export async function abrirBanco(ate = migrations.length): Promise<Banco> {
  const pg = new PGlite()
  await pg.exec(AMBIENTE_SUPABASE)
  for (const nome of migrations.slice(0, ate)) await pg.exec(lerSql(`migrations/${nome}`))
  return {
    executar: (sql) => pg.exec(sql),
    consultar: async (sql, valores) => (await pg.query<Linha>(sql, valores)).rows,
    fechar: () => pg.close(),
  }
}
