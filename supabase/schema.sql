-- 1. MASTER HARGA TOKO
create table if not exists public.store_prices (
  id uuid default gen_random_uuid() primary key,
  store text not null check (store in ('indomaret', 'alfamart', 'chandra', 'super_indo', 'lotte_mart', 'hypermart', 'transmart', 'alfamidi')),
  product_id text not null,
  product_name text not null,
  unit text not null,
  normal_price integer not null,
  promo_price integer,
  promo_start date,
  promo_end date,
  promo_type text check (promo_type in ('JSM', 'PSM', 'Gajian Untung', 'Tebus Murah', 'Beli 2 Gratis 1')),
  source text not null default 'google_sheet',
  last_updated timestamptz not null default now(),
  is_active boolean not null default true,
  image_url text,
  verified_count integer not null default 1,
  unique (store, product_id)
);

-- 2. MASTER RESEP & KOMPOSISI BAHAN (Agar tambah resep otomatis hitung harga)
create table if not exists public.recipes (
  id text primary key,
  name text not null,
  subtitle text,
  meal_types text[] not null,
  kcal integer not null,
  protein integer not null,
  carbs integer not null,
  fat integer not null,
  prep_time text,
  cook_time text,
  appliances text[],
  allergens text[],
  is_halal boolean not null default true,
  vibe text,
  localization_note text,
  steps jsonb not null default '[]'::jsonb,
  image_url text,
  created_at timestamptz default now()
);

create table if not exists public.recipe_ingredients (
  id uuid default gen_random_uuid() primary key,
  recipe_id text references public.recipes(id) on delete cascade,
  product_id text not null,
  display_label text not null,
  unit_ratio numeric(6,3) not null default 1.0,
  pantry_key text
);

-- 3. AUDIT LOG SCRAPER MINGGUAN
create table if not exists public.price_scrape_logs (
  id uuid default gen_random_uuid() primary key,
  run_at timestamptz not null default now(),
  store text not null,
  source_url text,
  raw_payload jsonb not null,
  status text not null default 'success'
);

-- 4. LAPORAN HARGA CROWDSOURCED + AUTO PROMOTE SAAT 3 USER MELAPORKAN HARGA SAMA
create table if not exists public.price_reports (
  id uuid default gen_random_uuid() primary key,
  store text not null,
  product_id text not null,
  reported_price integer not null,
  proof_image_url text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz default now()
);

create or replace function public.auto_promote_verified_price()
returns trigger as $$
declare
  same_report_count integer;
begin
  select count(*) into same_report_count
  from public.price_reports
  where store = new.store
    and product_id = new.product_id
    and reported_price = new.reported_price
    and status = 'pending';

  if same_report_count >= 3 then
    update public.store_prices
    set normal_price = new.reported_price,
        promo_price = null,
        source = 'user_report_verified',
        verified_count = verified_count + 3,
        last_updated = now()
    where store = new.store and product_id = new.product_id;

    update public.price_reports
    set status = 'approved'
    where store = new.store
      and product_id = new.product_id
      and reported_price = new.reported_price
      and status = 'pending';
  end if;

  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_auto_promote_price on public.price_reports;
create trigger trg_auto_promote_price
after insert on public.price_reports
for each row execute function public.auto_promote_verified_price();