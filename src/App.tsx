import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { CartProvider } from './features/cart/CartProvider'
import { StoreLayout } from './layouts/StoreLayout'
import { AdminPage } from './pages/AdminPage'
import { CartPage } from './pages/CartPage'
import { CheckoutPage } from './pages/CheckoutPage'
import { OrderStatusPage } from './pages/OrderStatusPage'
import { ProductDetailPage } from './pages/ProductDetailPage'
import { StorefrontPage } from './pages/StorefrontPage'

export default function App() {
  return (
    <BrowserRouter>
      <CartProvider>
        <Routes>
          <Route element={<StoreLayout />}>
            <Route index element={<StorefrontPage />} />
            <Route path="produk/:slug" element={<ProductDetailPage />} />
            <Route path="keranjang" element={<CartPage />} />
            <Route path="checkout" element={<CheckoutPage />} />
            <Route path="cek-pesanan" element={<OrderStatusPage />} />
          </Route>
          <Route path="admin" element={<AdminPage />} />
          <Route path="*" element={<StorefrontPage />} />
        </Routes>
      </CartProvider>
    </BrowserRouter>
  )
}
