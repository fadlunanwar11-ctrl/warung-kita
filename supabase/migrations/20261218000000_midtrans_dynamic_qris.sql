alter table public.orders
  add column if not exists payment_provider text,
  add column if not exists payment_reference text,
  add column if not exists payment_qr_string text,
  add column if not exists payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'pending', 'paid', 'expired', 'failed')),
  add column if not exists payment_expires_at timestamptz,
  add column if not exists paid_at timestamptz;

create unique index if not exists orders_payment_reference_idx
  on public.orders (payment_reference)
  where payment_reference is not null;

comment on column public.orders.payment_qr_string is
  'Dynamic QRIS payload returned by the payment provider; never expose server credentials.';
