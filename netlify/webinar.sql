create table public.webinar_registrations (
  event_id text not null,
  token_hash text not null,
  email text not null,
  details jsonb not null,
  amount integer not null check (amount > 0),
  order_id text unique,
  payment_id text unique,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  primary key (event_id, token_hash),
  unique (event_id, email),
  check ((payment_id is null) = (paid_at is null))
);

alter table public.webinar_registrations enable row level security;
revoke all on public.webinar_registrations from anon, authenticated;
grant select, insert, update on public.webinar_registrations to service_role;
