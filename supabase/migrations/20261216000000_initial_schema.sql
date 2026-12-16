create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '',
  price bigint not null check (price >= 0),
  stock integer not null default 0 check (stock >= 0),
  category text not null check (char_length(btrim(category)) between 1 and 80),
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  customer_name text not null,
  whatsapp text not null,
  address text not null,
  note text,
  total_amount bigint not null check (total_amount >= 0),
  status text not null default 'menunggu_bayar'
    check (status in ('menunggu_bayar', 'dibayar', 'dikirim', 'selesai', 'batal')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,
  unit_price bigint not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  subtotal bigint not null check (subtotal >= 0),
  created_at timestamptz not null default now()
);

create index if not exists products_active_created_idx
  on public.products (is_active, created_at desc);
create index if not exists orders_created_idx
  on public.orders (created_at desc);
create index if not exists order_items_order_id_idx
  on public.order_items (order_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
before update on public.products
for each row execute function public.set_updated_at();

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

alter table public.admin_users enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists admin_users_read_self_or_admin on public.admin_users;
create policy admin_users_read_self_or_admin
on public.admin_users
for select
to authenticated
using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists products_read_active on public.products;
create policy products_read_active
on public.products
for select
to anon, authenticated
using (is_active or (select public.is_admin()));

drop policy if exists products_admin_manage on public.products;
create policy products_admin_manage
on public.products
for all
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists orders_admin_read on public.orders;
create policy orders_admin_read
on public.orders
for select
to authenticated
using ((select public.is_admin()));

drop policy if exists orders_admin_update on public.orders;
create policy orders_admin_update
on public.orders
for update
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists order_items_admin_read on public.order_items;
create policy order_items_admin_read
on public.order_items
for select
to authenticated
using ((select public.is_admin()));

revoke all on public.admin_users, public.products, public.orders, public.order_items
  from anon, authenticated;
grant select on public.admin_users to authenticated;
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant select on public.orders, public.order_items to authenticated;
grant update (status) on public.orders to authenticated;

create or replace function public.place_order(
  p_customer_name text,
  p_whatsapp text,
  p_address text,
  p_note text,
  p_items jsonb
)
returns table (
  order_id uuid,
  order_code text,
  total_amount bigint
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order_id uuid := gen_random_uuid();
  v_order_code text;
  v_total bigint := 0;
  v_input record;
  v_line record;
  v_product public.products%rowtype;
begin
  if p_customer_name is null
    or char_length(btrim(p_customer_name)) not between 2 and 100 then
    raise exception 'Nama harus diisi (2–100 karakter).';
  end if;

  if p_whatsapp is null
    or p_whatsapp !~ '^[0-9+() -]{8,20}$' then
    raise exception 'Nomor WhatsApp tidak valid.';
  end if;

  if p_address is null
    or char_length(btrim(p_address)) not between 5 and 500 then
    raise exception 'Alamat harus diisi (5–500 karakter).';
  end if;

  if p_note is not null and char_length(p_note) > 500 then
    raise exception 'Catatan maksimal 500 karakter.';
  end if;

  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Daftar produk tidak valid.';
  end if;

  if jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 50 then
    raise exception 'Jumlah baris produk harus antara 1 dan 50.';
  end if;

  for v_input in
    select item
    from jsonb_array_elements(p_items) as entries(item)
  loop
    if jsonb_typeof(v_input.item) is distinct from 'object'
      or coalesce(v_input.item ->> 'product_id', '') = ''
      or coalesce(v_input.item ->> 'quantity', '') !~ '^[0-9]+$' then
      raise exception 'Data produk tidak valid.';
    end if;

    if (v_input.item ->> 'quantity')::integer not between 1 and 99 then
      raise exception 'Jumlah tiap produk harus antara 1 dan 99.';
    end if;
  end loop;

  for v_line in
    select
      (item ->> 'product_id')::uuid as product_id,
      sum((item ->> 'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as entries(item)
    group by (item ->> 'product_id')::uuid
    order by (item ->> 'product_id')::uuid
  loop
    if v_line.quantity > 99 then
      raise exception 'Jumlah gabungan tiap produk maksimal 99.';
    end if;

    select *
    into v_product
    from public.products
    where id = v_line.product_id
      and is_active = true
    for update;

    if not found then
      raise exception 'Produk tidak tersedia.';
    end if;

    if v_product.stock < v_line.quantity then
      raise exception 'Stok produk "%" tidak mencukupi.', v_product.name;
    end if;

    v_total := v_total + (v_product.price * v_line.quantity);
  end loop;

  loop
    v_order_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 20));
    exit when not exists (
      select 1 from public.orders where orders.order_code = v_order_code
    );
  end loop;

  insert into public.orders (
    id,
    order_code,
    customer_name,
    whatsapp,
    address,
    note,
    total_amount
  )
  values (
    v_order_id,
    v_order_code,
    btrim(p_customer_name),
    btrim(p_whatsapp),
    btrim(p_address),
    nullif(btrim(coalesce(p_note, '')), ''),
    v_total
  );

  for v_line in
    select
      (item ->> 'product_id')::uuid as product_id,
      sum((item ->> 'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as entries(item)
    group by (item ->> 'product_id')::uuid
    order by (item ->> 'product_id')::uuid
  loop
    select *
    into v_product
    from public.products
    where id = v_line.product_id;

    insert into public.order_items (
      order_id,
      product_id,
      product_name,
      unit_price,
      quantity,
      subtotal
    )
    values (
      v_order_id,
      v_product.id,
      v_product.name,
      v_product.price,
      v_line.quantity,
      v_product.price * v_line.quantity
    );

    update public.products
    set stock = stock - v_line.quantity
    where id = v_product.id;
  end loop;

  return query select v_order_id, v_order_code, v_total;
end;
$$;

revoke all on function public.place_order(text, text, text, text, jsonb) from public;
grant execute on function public.place_order(text, text, text, text, jsonb)
  to anon, authenticated;

create or replace function public.check_order_status(p_order_code text)
returns table (
  order_code text,
  status text,
  total_amount bigint,
  created_at timestamptz,
  items jsonb
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
  v_items jsonb;
begin
  if p_order_code is null
    or char_length(btrim(p_order_code)) < 12
    or char_length(btrim(p_order_code)) > 32 then
    return;
  end if;

  select *
  into v_order
  from public.orders as o
  where o.order_code = upper(btrim(p_order_code));

  if not found then
    return;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'product_name', oi.product_name,
        'quantity', oi.quantity,
        'unit_price', oi.unit_price,
        'subtotal', oi.subtotal
      )
      order by oi.created_at, oi.id
    ),
    '[]'::jsonb
  )
  into v_items
  from public.order_items as oi
  where oi.order_id = v_order.id;

  return query
  select v_order.order_code, v_order.status, v_order.total_amount,
    v_order.created_at, v_items;
end;
$$;

revoke all on function public.check_order_status(text) from public;
grant execute on function public.check_order_status(text) to anon, authenticated;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists product_images_public_read on storage.objects;
create policy product_images_public_read
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'product-images');

drop policy if exists product_images_admin_insert on storage.objects;
create policy product_images_admin_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'product-images'
  and (select public.is_admin())
);

drop policy if exists product_images_admin_update on storage.objects;
create policy product_images_admin_update
on storage.objects
for update
to authenticated
using (
  bucket_id = 'product-images'
  and (select public.is_admin())
)
with check (
  bucket_id = 'product-images'
  and (select public.is_admin())
);

drop policy if exists product_images_admin_delete on storage.objects;
create policy product_images_admin_delete
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'product-images'
  and (select public.is_admin())
);
