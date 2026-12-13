// The real database for index.ts: supabase-js with the service key from the function's environment.
// RLS is on with no policies, so only this key reads and writes the tables.
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import { type Db, type Env, serviceKey } from './db.ts';

export function serviceDb(env: Env): Db {
  if (!env.SUPABASE_URL) throw new Error('SUPABASE_URL is not set');
  const client = createClient(env.SUPABASE_URL, serviceKey(env), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return {
    async count(table, { since, ipHash }) {
      let query = client.from(table).select('id', { count: 'exact', head: true }).gte('created_at', since);
      if (ipHash) query = query.eq('ip_hash', ipHash);
      const { count, error } = await query;
      if (error) throw new Error(`count ${table}: ${error.message}`);
      return count ?? 0;
    },
    async insert(table, row) {
      const { error } = await client.from(table).insert(row);
      if (error) throw new Error(`insert ${table}: ${error.message}`);
    },
    async update(table, id, patch) {
      const { error } = await client.from(table).update(patch).eq('id', id);
      if (error) throw new Error(`update ${table}: ${error.message}`);
    },
  };
}
