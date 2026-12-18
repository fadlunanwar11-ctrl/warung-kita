export type Product = {
  id: string
  name: string
  slug: string
  description: string
  price: number
  stock: number
  category: string
  imageUrl: string | null
  isActive: boolean
  createdAt?: string
}

export type CartItem = {
  product: Product
  quantity: number
}

export type OrderStatus =
  | 'menunggu_bayar'
  | 'dibayar'
  | 'dikirim'
  | 'selesai'
  | 'batal'

export type OrderStatusResult = {
  order_code: string
  status: OrderStatus
  total_amount: number
  created_at: string
  payment_status: 'unpaid' | 'pending' | 'paid' | 'expired' | 'failed'
  payment_expires_at: string | null
  paid_at: string | null
  items: Array<{
    product_name: string
    quantity: number
    unit_price: number
    subtotal: number
  }>
}

export type Order = {
  id: string
  order_code: string
  customer_name: string
  whatsapp: string
  address: string
  note: string | null
  total_amount: number
  status: OrderStatus
  created_at: string
}

export type OrderItem = {
  id: string
  order_id: string
  product_id: string | null
  product_name: string
  unit_price: number
  quantity: number
  subtotal: number
}
