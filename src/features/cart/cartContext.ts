import { createContext, useContext } from 'react'
import type { CartItem, Product } from '../../types/store'

export type CartContextValue = {
  items: CartItem[]
  itemCount: number
  subtotal: number
  storageError: string | null
  addItem: (product: Product, quantity?: number) => void
  updateQuantity: (productId: string, quantity: number) => void
  removeItem: (productId: string) => void
  clearCart: () => void
}

export const CartContext = createContext<CartContextValue | null>(null)

export function useCart() {
  const context = useContext(CartContext)
  if (!context) {
    throw new Error('useCart harus digunakan di dalam CartProvider.')
  }
  return context
}
