import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingState } from '../components/Feedback'
import { Icon } from '../components/Icon'
import { getProductBySlug } from '../features/catalog/api'
import { useCart } from '../features/cart/cartContext'
import { formatRupiah } from '../lib/format'
import type { Product } from '../types/store'

export function ProductDetailPage() {
  const { slug = '' } = useParams()
  const { addItem } = useCart()
  const [requestResult, setRequestResult] = useState<{
    slug: string
    product: Product | null
    error: string | null
  } | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [added, setAdded] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const loading = requestResult?.slug !== slug
  const product = requestResult?.slug === slug ? requestResult.product : null
  const error = requestResult?.slug === slug ? requestResult.error : null

  useEffect(() => {
    let active = true
    getProductBySlug(slug)
      .then((result) => {
        if (active) {
          setRequestResult({ slug, product: result, error: null })
          setQuantity(1)
          setAdded(false)
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setRequestResult({
            slug,
            product: null,
            error:
              cause instanceof Error
                ? cause.message
                : 'Detail produk gagal dimuat.',
          })
        }
      })

    return () => {
      active = false
    }
  }, [slug, reloadKey])

  if (loading) return <LoadingState label="Memuat detail produk..." />
  if (error) {
    return (
      <ErrorState
        message={error}
        onRetry={() => {
          setRequestResult(null)
          setReloadKey((value) => value + 1)
        }}
      />
    )
  }
  if (!product) {
    return (
      <EmptyState
        message="Produk ini mungkin sudah tidak tersedia atau alamatnya keliru."
        title="Produk tidak ditemukan"
        action={
          <Link
            className="rounded-full bg-[#28785f] px-4 py-2 text-sm font-semibold text-white"
            to="/"
          >
            Kembali ke toko
          </Link>
        }
      />
    )
  }

  return (
    <div>
      <Link
        className="mb-5 inline-flex items-center gap-1 text-sm font-medium text-stone-500 hover:text-[#28785f]"
        to="/"
      >
        <Icon className="size-4 rotate-180" name="arrow" /> Kembali belanja
      </Link>
      <div className="grid gap-8 rounded-[2rem] border border-stone-100 bg-white p-4 sm:p-7 lg:grid-cols-2 lg:gap-12">
        <div className="aspect-square overflow-hidden rounded-[1.5rem] bg-stone-100">
          {product.imageUrl ? (
            <img
              alt={product.name}
              className="size-full object-cover"
              src={product.imageUrl}
            />
          ) : (
            <div className="grid size-full place-items-center text-stone-300">
              <Icon className="size-16" name="box" />
            </div>
          )}
        </div>
        <div className="flex flex-col py-1 sm:py-4">
          <span className="w-fit rounded-full bg-[#eaf2ed] px-3 py-1.5 text-xs font-semibold text-[#28785f]">
            {product.category}
          </span>
          <h1 className="mt-4 text-2xl font-bold leading-tight tracking-tight text-stone-900 sm:text-3xl">
            {product.name}
          </h1>
          <p className="mt-3 text-2xl font-extrabold tracking-tight text-[#28785f]">
            {formatRupiah(product.price)}
          </p>
          <div className="mt-5 flex items-center gap-2 text-sm text-stone-500">
            <span
              className={`size-2 rounded-full ${
                product.stock ? 'bg-emerald-500' : 'bg-stone-300'
              }`}
            />
            {product.stock ? `Stok tersedia: ${product.stock}` : 'Stok habis'}
          </div>
          <div className="my-6 h-px bg-stone-100" />
          <h2 className="text-sm font-bold text-stone-800">Tentang produk</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-7 text-stone-500">
            {product.description}
          </p>
          <div className="mt-auto pt-8">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex h-11 items-center rounded-full bg-[#f4f3ef] p-1">
                <button
                  aria-label="Kurangi jumlah"
                  className="grid size-9 place-items-center rounded-full text-stone-600 hover:bg-white disabled:opacity-40"
                  disabled={quantity <= 1}
                  onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                  type="button"
                >
                  <Icon className="size-4" name="minus" />
                </button>
                <span className="min-w-9 text-center text-sm font-bold">
                  {quantity}
                </span>
                <button
                  aria-label="Tambah jumlah"
                  className="grid size-9 place-items-center rounded-full text-stone-600 hover:bg-white disabled:opacity-40"
                  disabled={quantity >= product.stock}
                  onClick={() =>
                    setQuantity((value) => Math.min(product.stock, value + 1))
                  }
                  type="button"
                >
                  <Icon className="size-4" name="plus" />
                </button>
              </div>
              <button
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#28785f] px-5 text-sm font-bold text-white transition hover:bg-[#1d604c] disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!product.stock}
                onClick={() => {
                  addItem(product, quantity)
                  setAdded(true)
                }}
                type="button"
              >
                <Icon className="size-[18px]" name="bag" />
                {added ? 'Ditambahkan ke keranjang' : 'Tambah ke keranjang'}
              </button>
            </div>
            {added && (
              <Link
                className="mt-3 inline-flex w-full justify-center text-sm font-semibold text-[#28785f] hover:underline"
                to="/keranjang"
              >
                Lihat keranjang
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
