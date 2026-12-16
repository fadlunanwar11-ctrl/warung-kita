import { useState, type FormEvent } from 'react'
import { Link, Outlet, useNavigate, useSearchParams } from 'react-router-dom'
import { useCart } from '../features/cart/cartContext'
import { isSupabaseConfigured } from '../lib/supabase'
import { Icon } from '../components/Icon'

const currentYear = new Date().getFullYear()

export function StoreLayout() {
  const { itemCount } = useCart()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [query, setQuery] = useState(searchParams.get('q') ?? '')

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = query.trim()
    navigate(trimmed ? `/?q=${encodeURIComponent(trimmed)}` : '/')
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-stone-100 bg-[#faf9f6]/95 backdrop-blur-xl">
        {!isSupabaseConfigured && (
          <div className="bg-[#263d33] px-4 py-1.5 text-center text-[11px] font-medium tracking-wide text-white/85">
            Mode pratinjau · Hubungkan Supabase untuk mengaktifkan checkout dan admin
          </div>
        )}
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3.5 sm:gap-6 sm:px-6 lg:px-8">
          <Link className="flex shrink-0 items-center gap-2.5" to="/">
            <span className="grid size-10 place-items-center rounded-2xl bg-[#28785f] text-white shadow-sm shadow-[#28785f]/20">
              <span className="text-lg font-black">W</span>
            </span>
            <span className="hidden sm:block">
              <span className="block text-[15px] font-extrabold tracking-tight text-stone-900">
                Warung Kita
              </span>
              <span className="block text-[10px] font-medium tracking-[.13em] text-stone-400">
                PILIHAN DARI HATI
              </span>
            </span>
          </Link>

          <form
            className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full border border-stone-200 bg-white px-4 transition focus-within:border-[#28785f] focus-within:ring-4 focus-within:ring-[#28785f]/10 sm:mx-auto sm:max-w-xl"
            onSubmit={handleSearch}
            role="search"
          >
            <Icon className="size-[18px] shrink-0 text-stone-400" name="search" />
            <input
              aria-label="Cari produk"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-stone-400"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari produk favoritmu..."
              value={query}
            />
            <button
              className="hidden rounded-full bg-[#28785f] px-4 py-1.5 text-xs font-semibold text-white sm:block"
              type="submit"
            >
              Cari
            </button>
          </form>

          <nav aria-label="Navigasi utama" className="flex shrink-0 items-center gap-1">
            <Link
              className="hidden rounded-full px-3 py-2 text-sm font-medium text-stone-600 hover:bg-white hover:text-[#28785f] md:block"
              to="/cek-pesanan"
            >
              Cek pesanan
            </Link>
            <Link
              aria-label={`Keranjang, ${itemCount} item`}
              className="relative grid size-10 place-items-center rounded-full bg-white text-stone-700 ring-1 ring-stone-100 transition hover:text-[#28785f]"
              to="/keranjang"
            >
              <Icon className="size-5" name="bag" />
              {itemCount > 0 && (
                <span className="absolute -right-1 -top-1 grid min-h-[18px] min-w-[18px] place-items-center rounded-full bg-[#e8784b] px-1 text-[10px] font-bold text-white">
                  {itemCount > 99 ? '99+' : itemCount}
                </span>
              )}
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto min-h-[70vh] max-w-7xl px-4 pb-16 pt-5 sm:px-6 sm:pt-8 lg:px-8">
        <Outlet />
      </main>

      <footer className="border-t border-stone-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-7 text-xs text-stone-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>© {currentYear} Warung Kita. Belanja nyaman, pilihan berkesan.</p>
          <Link className="font-medium text-stone-500 hover:text-[#28785f]" to="/cek-pesanan">
            Lacak pesanan
          </Link>
        </div>
      </footer>
    </div>
  )
}
