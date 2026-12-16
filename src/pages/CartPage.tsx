import { Link } from 'react-router-dom'
import { EmptyState } from '../components/Feedback'
import { Icon } from '../components/Icon'
import { useCart } from '../features/cart/cartContext'
import { formatRupiah } from '../lib/format'

export function CartPage() {
  const { items, subtotal, storageError, updateQuantity, removeItem } = useCart()

  if (!items.length) {
    return (
      <EmptyState
        message="Yuk, temukan produk pilihan yang kamu suka dan tambahkan ke sini."
        title="Keranjangmu masih kosong"
        action={
          <Link
            className="rounded-full bg-[#28785f] px-5 py-2.5 text-sm font-semibold text-white"
            to="/"
          >
            Mulai belanja
          </Link>
        }
      />
    )
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-[#28785f]">
          Pilihanmu
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
          Keranjang belanja
        </h1>
        <p className="mt-1 text-sm text-stone-500">
          {items.reduce((sum, item) => sum + item.quantity, 0)} produk dipilih
        </p>
      </div>

      {storageError && (
        <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800" role="alert">
          {storageError}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_330px]">
        <section className="space-y-3" aria-label="Isi keranjang">
          {items.map(({ product, quantity }) => (
            <article
              className="flex gap-3 rounded-2xl border border-stone-100 bg-white p-3 sm:gap-4 sm:p-4"
              key={product.id}
            >
              <Link
                className="size-24 shrink-0 overflow-hidden rounded-xl bg-stone-100 sm:size-28"
                to={`/produk/${product.slug}`}
              >
                {product.imageUrl ? (
                  <img
                    alt={product.name}
                    className="size-full object-cover"
                    src={product.imageUrl}
                  />
                ) : (
                  <span className="grid size-full place-items-center text-stone-300">
                    <Icon className="size-8" name="box" />
                  </span>
                )}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-stone-400">
                      {product.category}
                    </p>
                    <Link
                      className="mt-1 block truncate text-sm font-bold text-stone-800 hover:text-[#28785f] sm:text-base"
                      to={`/produk/${product.slug}`}
                    >
                      {product.name}
                    </Link>
                  </div>
                  <button
                    aria-label={`Hapus ${product.name} dari keranjang`}
                    className="grid size-8 shrink-0 place-items-center rounded-full text-stone-400 hover:bg-red-50 hover:text-red-600"
                    onClick={() => removeItem(product.id)}
                    type="button"
                  >
                    <Icon className="size-4" name="trash" />
                  </button>
                </div>
                <p className="mt-auto pt-2 text-sm font-bold text-[#28785f]">
                  {formatRupiah(product.price)}
                </p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex h-8 items-center rounded-full bg-[#f4f3ef] p-0.5">
                    <button
                      aria-label={`Kurangi jumlah ${product.name}`}
                      className="grid size-7 place-items-center rounded-full hover:bg-white"
                      onClick={() => updateQuantity(product.id, quantity - 1)}
                      type="button"
                    >
                      <Icon className="size-3.5" name="minus" />
                    </button>
                    <span className="min-w-7 text-center text-xs font-bold">
                      {quantity}
                    </span>
                    <button
                      aria-label={`Tambah jumlah ${product.name}`}
                      className="grid size-7 place-items-center rounded-full hover:bg-white disabled:opacity-40"
                      disabled={quantity >= product.stock}
                      onClick={() => updateQuantity(product.id, quantity + 1)}
                      type="button"
                    >
                      <Icon className="size-3.5" name="plus" />
                    </button>
                  </div>
                  <span className="text-xs font-semibold text-stone-700">
                    {formatRupiah(product.price * quantity)}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </section>

        <aside className="h-fit rounded-2xl border border-stone-100 bg-white p-5 sm:p-6">
          <h2 className="font-bold text-stone-900">Ringkasan belanja</h2>
          <div className="mt-5 flex justify-between text-sm text-stone-500">
            <span>Subtotal produk</span>
            <span className="font-semibold text-stone-800">
              {formatRupiah(subtotal)}
            </span>
          </div>
          <div className="mt-3 flex justify-between text-sm text-stone-500">
            <span>Pengiriman</span>
            <span className="font-medium">Dikonfirmasi via WhatsApp</span>
          </div>
          <div className="my-5 border-t border-dashed border-stone-200" />
          <div className="flex justify-between font-bold text-stone-900">
            <span>Total sementara</span>
            <span>{formatRupiah(subtotal)}</span>
          </div>
          <p className="mt-2 text-xs leading-5 text-stone-400">
            Total akhir dan ongkos kirim dikonfirmasi saat pemesanan.
          </p>
          <Link
            className="mt-5 flex h-12 items-center justify-center rounded-full bg-[#28785f] px-4 text-sm font-bold text-white transition hover:bg-[#1d604c]"
            to="/checkout"
          >
            Lanjut ke checkout
          </Link>
          <Link
            className="mt-3 block text-center text-sm font-semibold text-stone-500 hover:text-[#28785f]"
            to="/"
          >
            Lanjut belanja
          </Link>
        </aside>
      </div>
    </div>
  )
}
