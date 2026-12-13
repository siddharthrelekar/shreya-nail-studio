create table if not exists public.clients (
  id uuid default gen_random_uuid() primary key,
  phone text unique not null,
  name text not null,
  pin text not null default '1234',
  points integer not null default 100,
  total_spent numeric not null default 0,
  visits integer not null default 0,
  created_at timestamptz default now()
);

create table if not exists public.bookings (
  id uuid default gen_random_uuid() primary key,
  client_phone text not null,
  client_name text not null,
  service_category text not null,
  service_name text not null,
  base_price numeric not null,
  design_addon numeric not null default 0,
  final_amount numeric not null,
  points_redeemed integer not null default 0,
  points_earned integer not null default 0,
  appointment_date date not null,
  appointment_time text not null,
  delivery_type text default 'Studio Visit',
  presson_size text,
  inspo_notes text,
  status text not null default 'Pending',
  created_at timestamptz default now()
);

alter table public.bookings add column if not exists presson_size text;

alter table public.clients enable row level security;
alter table public.bookings enable row level security;

drop policy if exists "Public read clients" on public.clients;
drop policy if exists "Public insert clients" on public.clients;
drop policy if exists "Public update clients" on public.clients;
drop policy if exists "Public read bookings" on public.bookings;
drop policy if exists "Public insert bookings" on public.bookings;
drop policy if exists "Public update bookings" on public.bookings;
drop policy if exists "Public delete bookings" on public.bookings;

create policy "Public read clients" on public.clients for select using (true);
create policy "Public insert clients" on public.clients for insert with check (true);
create policy "Public update clients" on public.clients for update using (true);

create policy "Public read bookings" on public.bookings for select using (true);
create policy "Public insert bookings" on public.bookings for insert with check (true);
create policy "Public update bookings" on public.bookings for update using (true);
create policy "Public delete bookings" on public.bookings for delete using (true);
