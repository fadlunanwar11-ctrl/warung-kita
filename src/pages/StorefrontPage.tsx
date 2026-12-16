import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingState } from '../components/Feedback'
import { Icon } from '../components/Icon'
import { ProductCard } from '../components/ProductCard'
import { getProducts } from '../features/catalog/api'
import type { Product } from '../types/store'

const categoryStyles = [
  { icon: '☕', color: 'bg-[#f5ede1]' },
  { icon: '✳', color: 'bg-[#f6e9e3]' },
  { icon: '⌂', color: 'bg-[#e9f0e9]' },
  { icon: '✿', color: 'bg-[#f1e9f3]' },
]
const emptyProducts: Product[] = []

export function StorefrontPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const search = (searchParams.get('q') ?? '').trim().toLowerCase()
  const [result, setResult] = useState<{
    reloadKey: number
    products: Product[]
    error: string | null
  } | null>(null)
  const [selectedCategory, setSelectedCategory] = useState('Semua')
  const [reloadKey, setReloadKey] = useState(0)
  const loading = result?.reloadKey !== reloadKey
  const products =
    result?.reloadKey === reloadKey ? result.products : emptyProducts
  const error = result?.reloadKey === reloadKey ? result.error : null

  useEffect(() => {
    let active = true
    getProducts()
      .then((result) => {
        if (active) setResult({ reloadKey, products: result, error: null })
      })
      .catch((cause: unknown) => {
        if (active) {
          setResult({
            reloadKey,
            products: [],
            error:
              cause instanceof Error ? cause.message : 'Produk gagal dimuat.',
          })
        }
      })

    return () => {
      active = false
    }
  }, [reloadKey])

  const categories = useMemo(
    () => ['Semua', ...new Set(products.map((product) => product.category))],
    [products],
  )

  const visibleProducts = useMemo(
    () =>
      products.filter((product) => {
        const matchesCategory =
          selectedCategory === 'Semua' ||
          product.category === selectedCategory
        const matchesSearch =
          !search ||
          `${product.name} ${product.category} ${product.description}`
            .toLowerCase()
            .includes(search)
        return matchesCategory && matchesSearch
      }),
    [products, search, selectedCategory],
  )

  return (
    <div className="space-y-10 sm:space-y-14">
      <section className="relative isolate overflow-hidden rounded-[2rem] bg-[#263d33] px-6 py-10 text-white sm:px-10 sm:py-14 lg:min-h-[330px] lg:px-14">
        <div className="absolute inset-0 -z-10 opacity-25">
          <img
            alt=""
            className="size-full object-cover"
            src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1800&q=85"
          />
        </div>
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#203a30] via-[#203a30]/90 to-[#203a30]/20" />
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-white/85">
            <span className="size-1.5 rounded-full bg-[#a7d6a5]" />
            PRODUK PILIHAN, HARGA BERSAHABAT
          </span>
          <h1 className="mt-5 max-w-xl text-3xl font-semibold leading-[1.13] tracking-tight sm:text-5xl">
            Temukan yang baik,
            <br className="hidden sm:block" /> nikmati setiap hari.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-white/70 sm:text-base">
            Pilihan sederhana untuk menemani keseharianmu. Dipilih dengan teliti,
            dikirim langsung dengan sepenuh hati.
          </p>
          <a
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-bold text-[#263d33] transition hover:bg-[#e8f1e9]"
            href="#produk"
          >
            Jelajahi produk <Icon className="size-4" name="arrow" />
          </a>
        </div>
        <div className="absolute bottom-7 right-8 hidden rounded-2xl border border-white/20 bg-white/10 px-4 py-3 backdrop-blur-md lg:block">
          <p className="text-xs text-white/70">Pilihan dari hati</p>
          <p className="mt-0.5 text-sm font-semibold">Satu toko, banyak cerita.</p>
        </div>
      </section>

      <section aria-label="Kategori produk">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#28785f]">
              Temukan favoritmu
            </p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-stone-900 sm:text-2xl">
              Belanja per kategori
            </h2>
          </div>
          <span className="hidden text-xs text-stone-400 sm:block">
            Pilihan praktis untuk setiap hari
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {categories
            .filter((category) => category !== 'Semua')
            .map((category, index) => {
              const style = categoryStyles[index % categoryStyles.length]
              return (
                <button
                  className={`flex min-h-[76px] items-center gap-3 rounded-2xl ${style.color} px-4 text-left transition hover:-translate-y-0.5 hover:shadow-sm`}
                  key={category}
                  onClick={() => {
                    setSelectedCategory(
                      selectedCategory === category ? 'Semua' : category,
                    )
                    document
                      .getElementById('produk')
                      ?.scrollIntoView({ behavior: 'smooth' })
                  }}
                  type="button"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/80 text-xl text-stone-700">
                    {style.icon}
                  </span>
                  <span className="text-xs font-semibold leading-5 text-stone-700 sm:text-sm">
                    {category}
                  </span>
                </button>
              )
            })}
        </div>
      </section>

      <section id="produk" className="scroll-mt-32">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#28785f]">
              {search ? 'Hasil pencarian' : 'Dikurasi untukmu'}
            </p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-stone-900 sm:text-2xl">
              {search ? `Produk “${searchParams.get('q')}”` : 'Produk pilihan'}
            </h2>
          </div>
          <span className="text-xs text-stone-400">
            {visibleProducts.length} produk
          </span>
        </div>

        <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
          {categories.map((category) => (
            <button
              aria-pressed={selectedCategory === category}
              className={`whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition ${
                selectedCategory === category
                  ? 'bg-[#28785f] text-white'
                  : 'bg-white text-stone-500 ring-1 ring-stone-200 hover:text-[#28785f]'
              }`}
              key={category}
              onClick={() => setSelectedCategory(category)}
              type="button"
            >
              {category}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingState label="Menyiapkan pilihan produk..." />
        ) : error ? (
          <ErrorState
            message={error}
            onRetry={() => setReloadKey((value) => value + 1)}
          />
        ) : visibleProducts.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
            {visibleProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <EmptyState
            message="Coba kata kunci lain atau pilih kategori yang berbeda."
            title="Produk belum ditemukan"
            action={
              <button
                className="rounded-full bg-[#28785f] px-4 py-2 text-sm font-semibold text-white"
                onClick={() => {
                  setSelectedCategory('Semua')
                  setSearchParams({})
                }}
                type="button"
              >
                Lihat semua produk
              </button>
            }
          />
        )}
      </section>

      <section className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-[#e7e2d9] bg-[#f3f1ec] p-6 sm:flex-row sm:items-center sm:px-8">
        <div>
          <p className="text-sm font-bold text-stone-800">Sudah punya kode pesanan?</p>
          <p className="mt-1 text-sm text-stone-500">
            Cek status pesananmu dengan mudah kapan saja.
          </p>
        </div>
        <Link
          className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-[#28785f] ring-1 ring-stone-200 transition hover:ring-[#28785f]"
          to="/cek-pesanan"
        >
          Lacak pesanan <Icon className="size-4" name="arrow" />
        </Link>
      </section>
    </div>
  )
}
