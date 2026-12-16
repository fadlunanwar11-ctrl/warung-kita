import {
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { CartItem, Product } from '../../types/store'
import { CartContext } from './cartContext'

const STORAGE_KEY = 'warung-kita-cart-v1'

function readStoredItems(): CartItem[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return []

    const value: unknown = JSON.parse(saved)
    if (!Array.isArray(value)) {
      console.warn('Keranjang tersimpan memiliki format yang tidak valid.')
      localStorage.removeItem(STORAGE_KEY)
      return []
    }

    return value.filter(
      (item): item is CartItem =>
        typeof item === 'object' &&
        item !== null &&
        'product' in item &&
        'quantity' in item &&
        typeof item.quantity === 'number' &&
        item.quantity > 0 &&
        typeof item.product === 'object' &&
        item.product !== null &&
        'id' in item.product &&
        typeof item.product.id === 'string',
    )
  } catch (error) {
    console.warn('Keranjang tersimpan tidak dapat dibaca.', error)
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(readStoredItems)
  const [storageError, setStorageError] = useState<string | null>(null)

  const persistItems = useCallback((nextItems: CartItem[]) => {
    setItems(nextItems)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextItems))
      setStorageError(null)
    } catch (error) {
      console.error('Keranjang tidak dapat disimpan ke perangkat.', error)
      setStorageError('Keranjang tidak dapat disimpan di perangkat ini.')
    }
  }, [])

  const addItem = useCallback((product: Product, quantity = 1) => {
    const existing = items.find((item) => item.product.id === product.id)
    const nextQuantity = Math.min(
      product.stock,
      (existing?.quantity ?? 0) + quantity,
    )
    if (nextQuantity < 1) return

    const nextItems = existing
      ? items.map((item) =>
          item.product.id === product.id
            ? { product, quantity: nextQuantity }
            : item,
        )
      : [...items, { product, quantity: nextQuantity }]
    persistItems(nextItems)
  }, [items, persistItems])

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    const nextItems = items
      .map((item) =>
        item.product.id === productId
          ? {
              ...item,
              quantity: Math.min(item.product.stock, quantity),
            }
          : item,
      )
      .filter((item) => item.quantity > 0)
    persistItems(nextItems)
  }, [items, persistItems])

  const removeItem = useCallback((productId: string) => {
    persistItems(items.filter((item) => item.product.id !== productId))
  }, [items, persistItems])

  const clearCart = useCallback(() => persistItems([]), [persistItems])

  const value = useMemo(
    () => ({
      items,
      itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
      subtotal: items.reduce(
        (sum, item) => sum + item.product.price * item.quantity,
        0,
      ),
      storageError,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [
      items,
      storageError,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    ],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
