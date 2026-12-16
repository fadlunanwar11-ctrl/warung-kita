import { Link } from 'react-router-dom'
import { useCart } from '../features/cart/cartContext'
import { formatRupiah } from '../lib/format'
import type { Product } from '../types/store'
import { Icon } from './Icon'

export function ProductCard({ product }: { product: Product }) {
  const { addItem } = useCart()

  return (
    <article className="group min-w-0 overflow-hidden rounded-[1.35rem] border border-stone-100 bg-white transition hover:-translate-y-1 hover:shadow-[0_16px_40px_-24px_rgba(27,54,43,.32)]">
      <Link
        aria-label={`Lihat ${product.name}`}
        className="relative block aspect-[1.08/1] overflow-hidden bg-stone-100"
        to={`/produk/${product.slug}`}
      >
        {product.imageUrl ? (
          <img
            alt={product.name}
            className="size-full object-cover transition duration-500 group-hover:scale-105"
            loading="lazy"
            src={product.imageUrl}
          />
        ) : (
          <div className="grid size-full place-items-center text-stone-300">
            <Icon className="size-12" name="box" />
          </div>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-stone-600 backdrop-blur">
          {product.category}
        </span>
      </Link>
      <div className="p-3.5 sm:p-4">
        <Link
          className="line-clamp-1 text-sm font-semibold text-stone-800 hover:text-[#28785f] sm:text-base"
          to={`/produk/${product.slug}`}
        >
          {product.name}
        </Link>
        <p className="mt-1.5 font-bold tracking-tight text-[#28785f]">
          {formatRupiah(product.price)}
        </p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-xs text-stone-400">Stok {product.stock}</span>
          <button
            aria-label={`Tambah ${product.name} ke keranjang`}
            className="grid size-9 shrink-0 place-items-center rounded-full bg-[#eaf2ed] text-[#28785f] transition hover:bg-[#28785f] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            disabled={product.stock < 1}
            onClick={() => addItem(product)}
            type="button"
          >
            <Icon className="size-[18px]" name="plus" />
          </button>
        </div>
      </div>
    </article>
  )
}
