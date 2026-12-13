// The owner's WhatsApp message about a new lead, through Green API:
//   POST {GREEN_API_URL}/waInstance{GREEN_API_ID_INSTANCE}/sendMessage/{GREEN_API_TOKEN}  { chatId, message }
// GREEN_API_URL is the instance's host as Green API's console shows it (default https://7107.api.greenapi.com);
// OWNER_CHAT_ID is the owner's number with country code, as 972501234567 or 972501234567@c.us.
import type { Env } from '../_shared/db.ts';
import type { Lead } from '../_shared/validate.ts';

const HOST = 'https://7107.api.greenapi.com';
const WAIT = 5000;   // the page gives up after 8 seconds; the row is saved before this

/** A personal chat id: digits and @c.us; a group id (@g.us) is kept as it is. */
export function chatId(value: string): string {
  return value.includes('@') ? value.trim() : `${value.replace(/\D/g, '')}@c.us`;
}

export function leadMessage(lead: Lead): string {
  return [
    'פנייה חדשה מהאתר',
    `שם: ${lead.name}`,
    `טלפון / אימייל: ${lead.contact}`,
    `שירות: ${lead.service}`,
    `שפת העמוד: ${lead.lang || '-'}`,
    `הודעה: ${lead.message || '-'}`,
  ].join('\n');
}

export function greenApiNotify(env: Env, fetcher: typeof fetch = fetch): (lead: Lead) => Promise<boolean> {
  return async lead => {
    const id = env.GREEN_API_ID_INSTANCE, token = env.GREEN_API_TOKEN, owner = env.OWNER_CHAT_ID;
    if (!id || !token || !owner) throw new Error('Green API is not set up (GREEN_API_ID_INSTANCE, GREEN_API_TOKEN, OWNER_CHAT_ID)');
    const host = (env.GREEN_API_URL || HOST).replace(/\/+$/, '');
    const res = await fetcher(`${host}/waInstance${id}/sendMessage/${token}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chatId: chatId(owner), message: leadMessage(lead) }),
      signal: AbortSignal.timeout(WAIT),
    });
    // the token is in the URL: never log the URL or the response body
    if (!res.ok) throw new Error(`Green API answered ${res.status}`);
    await res.body?.cancel();
    return true;
  };
}
