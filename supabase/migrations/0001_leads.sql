-- The order form's leads (spec 7.6). Written only by the `lead` function with the service role:
-- RLS is on and there is no policy, so the public (anon / publishable) key reads and writes nothing.
-- No plain IP is stored: ip_hash is SHA-256 of the IP and the IP_SALT secret.

create table public.leads (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  name        text not null check (char_length(name) between 2 and 80),
  contact     text not null check (char_length(contact) between 3 and 254),
  service     text not null,
  message     text not null default '' check (char_length(message) <= 1000),
  lang        text check (lang in ('he', 'en', 'es')),
  ip_hash     text not null,
  notified    boolean not null default false
);

comment on table public.leads is 'Order form leads. Service role only (RLS on, no policies).';

alter table public.leads enable row level security;

-- rate limit: leads from one ip_hash in the last hour
create index leads_ip_hash_created_at_idx on public.leads (ip_hash, created_at desc);
