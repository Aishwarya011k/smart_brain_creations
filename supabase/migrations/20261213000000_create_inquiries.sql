create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  inquiry_type text not null check (inquiry_type in ('contact', 'demo')),
  full_name text not null check (length(btrim(full_name)) > 0),
  school_name text not null check (length(btrim(school_name)) > 0),
  email text not null,
  phone text not null default '',
  message text not null default '',
  class_range text not null default '',
  preferred_time text not null default '',
  notes text not null default ''
);

alter table public.inquiries enable row level security;
revoke all on table public.inquiries from anon, authenticated;
grant insert on table public.inquiries to service_role;
