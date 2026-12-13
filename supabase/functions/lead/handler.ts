// The order form (spec 7.6): POST { name, contact, service, message, lang, website } from the site.
// The honeypot (`website`) filled: 200 and nothing kept. Otherwise the checks, at most LEAD_HOURLY_LIMIT
// (default 5, content/shared.json) leads an hour per visitor, the row, then the owner's WhatsApp message.
// 200 { ok: true } once the row is saved, even when WhatsApp fails (the row says notified = false).
// 400 wrong input, 429 too many, 500 anything else: the page then offers its WhatsApp button.
import lists from '../_shared/site/lists.json' with { type: 'json' };
import { gate, json, readJson } from '../_shared/cors.ts';
import type { Db, Env } from '../_shared/db.ts';
import { clientIp, ipHash } from '../_shared/iphash.ts';
import { countSince, envInt, hourBefore } from '../_shared/ratelimit.ts';
import { type Lead, validateLead } from '../_shared/validate.ts';

export interface LeadDeps {
  db: Db;
  /** Tells the owner; resolves false or throws when the message did not go. */
  notify: (lead: Lead) => Promise<boolean>;
  env: Env;
  now: () => Date;
}

const filled = (v: unknown) => v != null && String(v).trim() !== '';

export function createLeadHandler({ db, notify, env, now }: LeadDeps): (req: Request) => Promise<Response> {
  return async req => {
    const door = gate(req, env);
    if ('done' in door) return door.done;
    const h = door.headers;

    const body = await readJson(req);
    if (body === undefined) return json(400, { error: 'invalid', fields: [] }, h);
    // a bot filled the field people never see: it gets the same answer as a person, and nothing is kept
    if (body && typeof body === 'object' && filled((body as Record<string, unknown>).website)) return json(200, { ok: true }, h);

    const checked = validateLead(body);
    if (!checked.ok) return json(400, { error: 'invalid', fields: checked.fields }, h);
    const lead = checked.value;

    try {
      const hash = await ipHash(clientIp(req), env.IP_SALT);
      const limit = envInt(env.LEAD_HOURLY_LIMIT, lists.limits.leads_per_hour);
      if (await countSince(db, 'leads', hash, hourBefore(now())) >= limit) return json(429, { error: 'limit' }, h);

      const id = crypto.randomUUID();
      await db.insert('leads', { id, ...lead, ip_hash: hash, notified: false });

      let notified = false;
      try {
        notified = (await notify(lead)) !== false;
      } catch (e) {
        console.error('lead: WhatsApp notification failed', id, e instanceof Error ? e.message : e);
      }
      if (notified) {
        await db.update('leads', id, { notified: true }).catch(e => console.error('lead: notified flag not saved', id, e.message));
      } else {
        console.error('lead: saved without notification', id);
      }
      return json(200, { ok: true }, h);
    } catch (e) {
      console.error('lead:', e instanceof Error ? e.message : e);
      return json(500, { error: 'server' }, h);
    }
  };
}
