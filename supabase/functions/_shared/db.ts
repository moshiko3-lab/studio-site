// What the handlers need from the database, so the tests can hand them a fake (fake_db.ts) and index.ts the
// real one (supabase.ts). No imports here: the tests run without fetching any package.

export type Env = Record<string, string | undefined>;
export type Table = 'leads' | 'previews';
export type Row = Record<string, unknown>;

export interface Db {
  /** Rows created at or after `since` (ISO time), only those of `ipHash` when it is given. */
  count(table: Table, filter: { since: string; ipHash?: string }): Promise<number>;
  /** Throws when the row was not written. */
  insert(table: Table, row: Row): Promise<void>;
  update(table: Table, id: string, patch: Row): Promise<void>;
}

/**
 * The key that bypasses RLS, from the function's own environment (Supabase sets both, nothing to configure):
 * the new secret key (SUPABASE_SECRET_KEYS, a JSON object; its `default` entry), else the legacy
 * service_role key, which Supabase retires at the end of 2026.
 */
export function serviceKey(env: Env): string {
  const keys = env.SUPABASE_SECRET_KEYS;
  if (keys) {
    try {
      const key = JSON.parse(keys)?.default;
      if (typeof key === 'string' && key) return key;
    } catch {
      // not JSON: fall back to the legacy key
    }
  }
  if (env.SUPABASE_SERVICE_ROLE_KEY) return env.SUPABASE_SERVICE_ROLE_KEY;
  throw new Error('no service key: neither SUPABASE_SECRET_KEYS nor SUPABASE_SERVICE_ROLE_KEY is set');
}
