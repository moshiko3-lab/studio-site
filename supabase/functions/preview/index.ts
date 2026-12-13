// Supabase Edge Function `preview`: the real database and the official Anthropic SDK around the tested handler.
import Anthropic from 'npm:@anthropic-ai/sdk@1.20.0';
import { serviceDb } from '../_shared/supabase.ts';
import { type ClaudeClient, createPreviewHandler, type PreviewRequest } from './handler.ts';

// `deno check` proves the handler's request is one the SDK accepts, key by key (a misspelt parameter
// would otherwise be sent and ignored), and that the real client fits what the handler calls.
type Unknown<A, B> = Exclude<keyof A, keyof B>;
const _knownKeys: [
  Unknown<PreviewRequest, Anthropic.Beta.MessageCreateParamsNonStreaming>,
  Unknown<PreviewRequest['output_config'], Anthropic.Beta.BetaOutputConfig>,
] extends [never, never] ? true : never = true;
const _accepted = (r: PreviewRequest): Anthropic.Beta.MessageCreateParamsNonStreaming => r;
void _knownKeys, _accepted;

const env = Deno.env.toObject();
// the page gives up after 20 seconds: no retry that would answer after it stopped listening
const claude: ClaudeClient = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: 18_000, maxRetries: 0 });

Deno.serve(createPreviewHandler({ db: serviceDb(env), claude, env, now: () => new Date() }));
