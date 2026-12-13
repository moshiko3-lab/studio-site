// Counting what one visitor (ip_hash) or everyone did in a window, through the injected database.
import type { Db, Table } from './db.ts';

export const HOUR = 3_600_000;

/** Rows of `ipHash` in `table` since `sinceIso`. */
export function countSince(db: Db, table: Table, ipHash: string, sinceIso: string): Promise<number> {
  return db.count(table, { since: sinceIso, ipHash });
}

/** Every row in `table` since `sinceIso` (the daily cap). */
export function countAllSince(db: Db, table: Table, sinceIso: string): Promise<number> {
  return db.count(table, { since: sinceIso });
}

export const hourBefore = (now: Date) => new Date(now.getTime() - HOUR).toISOString();

/** Midnight UTC of `now`'s day: the daily cap counts from there. */
export const dayStart = (now: Date) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();

/** A whole number from the environment (a limit), or the default when unset or not a whole number >= 0. */
export function envInt(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return value != null && value.trim() !== '' && Number.isInteger(n) && n >= 0 ? n : fallback;
}
