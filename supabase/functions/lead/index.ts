// Supabase Edge Function `lead`: the real database and Green API around the tested handler.
import { serviceDb } from '../_shared/supabase.ts';
import { createLeadHandler } from './handler.ts';
import { greenApiNotify } from './notify.ts';

const env = Deno.env.toObject();

Deno.serve(createLeadHandler({ db: serviceDb(env), notify: greenApiNotify(env), env, now: () => new Date() }));
