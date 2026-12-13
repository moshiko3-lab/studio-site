-- The live previews Claude wrote (spec 7.7): what visitors ask for (market research), what each cost
-- (tokens, model), and the counts behind the hourly limit and the daily cap. Written only by the
-- `preview` function with the service role: RLS is on and there is no policy.
-- ok = false: Claude declined, failed, or its answer did not pass the checks (result holds why).

create table public.previews (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  lang           text check (lang in ('he', 'en', 'es')),
  text           text not null check (char_length(text) <= 300),
  result         jsonb,
  ok             boolean not null default false,
  model          text,
  input_tokens   integer,
  output_tokens  integer,
  ip_hash        text not null
);

comment on table public.previews is 'Live preview requests and answers. Service role only (RLS on, no policies).';

alter table public.previews enable row level security;

-- hourly limit: previews from one ip_hash in the last hour
create index previews_ip_hash_created_at_idx on public.previews (ip_hash, created_at desc);
-- daily cap: every preview since the start of the day (UTC)
create index previews_created_at_idx on public.previews (created_at);
