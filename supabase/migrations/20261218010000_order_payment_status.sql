drop function if exists public.check_order_status(text);

create function public.check_order_status(p_order_code text)
returns table (
  order_code text,
  status text,
  total_amount bigint,
  created_at timestamptz,
  items jsonb,
  payment_status text,
  payment_expires_at timestamptz,
  paid_at timestamptz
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

  select * into v_order
  from public.orders
  where orders.order_code = upper(btrim(p_order_code));

  if not found then return; end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'product_name', oi.product_name,
        'quantity', oi.quantity,
        'unit_price', oi.unit_price,
        'subtotal', oi.subtotal
      ) order by oi.created_at, oi.id
    ), '[]'::jsonb
  ) into v_items
  from public.order_items oi
  where oi.order_id = v_order.id;

  return query select
    v_order.order_code, v_order.status, v_order.total_amount,
    v_order.created_at, v_items, v_order.payment_status,
    v_order.payment_expires_at, v_order.paid_at;
end;
$$;

revoke all on function public.check_order_status(text) from public;
grant execute on function public.check_order_status(text) to anon, authenticated;
