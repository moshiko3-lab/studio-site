// An in-memory Db for the tests: rows get created_at from the test's clock, counts filter like the real
// query (created_at >= since, ip_hash =), and `fail` makes the next calls of one kind throw.
import type { Db, Row, Table } from './db.ts';

export interface FakeDb extends Db {
  rows: Record<Table, Row[]>;
  fail: { count?: boolean; insert?: boolean; update?: boolean };
  calls: string[];
}

export function fakeDb(now: () => Date, seed: Partial<Record<Table, Row[]>> = {}): FakeDb {
  const rows: Record<Table, Row[]> = { leads: [...(seed.leads || [])], previews: [...(seed.previews || [])] };
  const fail: FakeDb['fail'] = {};
  const calls: string[] = [];
  return {
    rows, fail, calls,
    count(table, { since, ipHash }) {
      calls.push(`count ${table}`);
      if (fail.count) return Promise.reject(new Error('count failed'));
      return Promise.resolve(rows[table].filter(r =>
        String(r.created_at) >= since && (ipHash === undefined || r.ip_hash === ipHash)).length);
    },
    insert(table, row) {
      calls.push(`insert ${table}`);
      if (fail.insert) return Promise.reject(new Error('insert failed'));
      rows[table].push({ created_at: now().toISOString(), ...row });
      return Promise.resolve();
    },
    update(table, id, patch) {
      calls.push(`update ${table}`);
      if (fail.update) return Promise.reject(new Error('update failed'));
      const row = rows[table].find(r => r.id === id);
      if (row) Object.assign(row, patch);
      return Promise.resolve();
    },
  };
}

/** n rows of `ipHash`, `minutesAgo` before `now`. */
export function pastRows(n: number, ipHash: string, now: Date, minutesAgo = 10): Row[] {
  const at = new Date(now.getTime() - minutesAgo * 60_000).toISOString();
  return Array.from({ length: n }, (_, i) => ({ id: `seed-${i}`, ip_hash: ipHash, created_at: at }));
}
