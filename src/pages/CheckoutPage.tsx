import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ErrorState, EmptyState } from '../components/Feedback'
import { Icon } from '../components/Icon'
import { useCart } from '../features/cart/cartContext'
import { formatRupiah } from '../lib/format'
import {
  isSupabaseConfigured,
  sellerWhatsApp,
  supabase,
} from '../lib/supabase'

type CreatedOrder = {
  order_id: string
  order_code: string
  total_amount: number
}

type CheckoutFields = {
  name: string
  whatsapp: string
  address: string
  note: string
}

const initialFields: CheckoutFields = {
  name: '',
  whatsapp: '',
  address: '',
  note: '',
}

export function CheckoutPage() {
  const { items, subtotal, clearCart } = useCart()
  const [fields, setFields] = useState(initialFields)
  const [order, setOrder] = useState<CreatedOrder | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [qrUrl, setQrUrl] = useState<string | null>(null)
  const [qrLoading, setQrLoading] = useState(false)
  const [qrError, setQrError] = useState<string | null>(null)
  const [paymentStatus, setPaymentStatus] = useState<'pending' | 'paid' | 'expired' | 'failed'>('pending')
  const [expiresAt, setExpiresAt] = useState<string | null>(null)

  useEffect(() => {
    if (!order || !supabase) return
    let active = true
    const createQr = async () => {
      setQrLoading(true)
      const { data, error: invokeError } = await supabase.functions.invoke('create-midtrans-qris', { body: { order_id: order.order_id } })
      if (!active) return
      setQrLoading(false)
      if (invokeError || !data?.qr_url) {
        setQrError(data?.error ?? invokeError?.message ?? 'QRIS gagal dibuat. Silakan hubungi penjual.')
        return
      }
      setQrUrl(data.qr_url)
      setExpiresAt(data.expires_at ?? null)
      setPaymentStatus(data.payment_status ?? 'pending')
    }
    void createQr()
    const timer = window.setInterval(async () => {
      const { data, error: statusError } = await supabase.rpc('check_order_status', { p_order_code: order.order_code })
      if (!active || statusError) return
      const row = Array.isArray(data) ? data[0] : null
      if (row?.payment_status === 'paid') {
        setPaymentStatus('paid')
        window.clearInterval(timer)
      } else if (row?.payment_status === 'expired' || row?.payment_status === 'failed') {
        setPaymentStatus(row.payment_status)
        window.clearInterval(timer)
      }
    }, 5000)
    return () => { active = false; window.clearInterval(timer) }
  }, [order])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !isSupabaseConfigured) {
      setError(
        'Checkout belum aktif. Atur kredensial Supabase di file .env lalu jalankan ulang aplikasi.',
      )
      return
    }

    setLoading(true)
    setError(null)
    const { data, error: rpcError } = await supabase.rpc('place_order', {
      p_customer_name: fields.name.trim(),
      p_whatsapp: fields.whatsapp.trim(),
      p_address: fields.address.trim(),
      p_note: fields.note.trim() || null,
      p_items: items.map(({ product, quantity }) => ({
        product_id: product.id,
        quantity,
      })),
    })
    setLoading(false)

    if (rpcError) {
      setError(
        `Pesanan belum berhasil dibuat. Periksa stok dan koneksi, lalu coba lagi. (${rpcError.message})`,
      )
      return
    }

    const result = Array.isArray(data) ? data[0] : data
    if (
      !result ||
      typeof result.order_code !== 'string' ||
      typeof result.total_amount !== 'number'
    ) {
      setError('Respons checkout tidak lengkap. Silakan hubungi admin toko.')
      return
    }

    setOrder(result as CreatedOrder)
    clearCart()
  }

  if (!items.length && !order) {
    return (
      <EmptyState
        message="Tambahkan produk ke keranjang sebelum melanjutkan checkout."
        title="Belum ada produk untuk checkout"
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

  if (order) {
    const sellerNumber = sellerWhatsApp.replace(/\D/g, '')
    const message = encodeURIComponent(
      `Halo, saya ingin konfirmasi pesanan ${order.order_code}. Total pesanan ${formatRupiah(order.total_amount)}.`,
    )
    const whatsappUrl = sellerNumber
      ? `https://wa.me/${sellerNumber}?text=${message}`
      : null

    return (
      <div className="mx-auto max-w-2xl">
        <div className="overflow-hidden rounded-4xl border border-stone-100 bg-white">
          <div className="bg-[#263d33] px-6 py-9 text-center text-white sm:px-10">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-white/15">
              <Icon className="size-7" name="check" />
            </span>
            <p className="mt-4 text-xs font-bold uppercase tracking-[.16em] text-white/65">
              Pesanan berhasil dibuat
            </p>
            <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
              Satu langkah lagi
            </h1>
            <p className="mt-2 text-sm text-white/70">
              Selesaikan pembayaran transfer, lalu konfirmasi melalui WhatsApp.
            </p>
          </div>
          <div className="space-y-5 p-5 sm:p-8">
            <div className="rounded-2xl bg-[#f5f4ef] p-4 text-center">
              <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                Kode pesanan
              </p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-[.12em] text-[#28785f]">
                {order.order_code}
              </p>
              <Link
                className="mt-2 inline-block text-xs font-semibold text-stone-500 underline underline-offset-2"
                to={`/cek-pesanan?kode=${encodeURIComponent(order.order_code)}`}
              >
                Simpan kode dan cek status
              </Link>
            </div>

            <div className="flex items-start justify-between gap-4">
              <span className="text-sm text-stone-500">Total transfer</span>
              <span className="text-right font-bold text-stone-900">
                {formatRupiah(order.total_amount)}
              </span>
            </div>

            <div className="rounded-2xl border border-stone-100 p-4 text-center">
              <h2 className="font-bold text-stone-900">Bayar otomatis dengan QRIS</h2>
              <p className="mt-1 text-xs text-stone-500">Pindai QRIS berikut. Nominal pembayaran sudah otomatis sesuai total pesanan.</p>
              {qrLoading && <p className="py-8 text-sm text-stone-500">Membuat QRIS pembayaran...</p>}
              {qrError && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{qrError}</p>}
              {qrUrl && paymentStatus === 'pending' && <img alt="QRIS pembayaran dinamis" className="mx-auto mt-4 max-h-72 w-full object-contain" src={qrUrl} />}
              {paymentStatus === 'paid' && <p className="mt-4 rounded-xl bg-emerald-50 p-4 font-semibold text-emerald-800">Pembayaran berhasil diterima. Pesanan kamu sedang diproses!</p>}
              {paymentStatus === 'expired' && <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">QRIS sudah kedaluwarsa. Hubungi penjual untuk membuat pembayaran baru.</p>}
              {paymentStatus === 'failed' && <p className="mt-4 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">Pembayaran gagal atau dibatalkan. Hubungi penjual.</p>}
              {expiresAt && paymentStatus === 'pending' && <p className="mt-3 text-xs text-stone-500">Berlaku sampai {new Date(expiresAt).toLocaleString('id-ID')}</p>}
              <p className="mt-3 text-xs text-stone-400">Status pembayaran diperbarui otomatis. Jangan tutup halaman sampai pembayaran terkonfirmasi.</p>
            </div>

            <p className="text-center text-xs leading-5 text-stone-400">
              Simpan kode pesanan untuk memantau status. Jangan membagikan kode
              ini kepada orang lain.
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-[#28785f]">
          Hampir selesai
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
          Checkout
        </h1>
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <form
          className="space-y-5 rounded-2xl border border-stone-100 bg-white p-5 sm:p-7"
          onSubmit={handleSubmit}
        >
          <div>
            <h2 className="font-bold text-stone-900">Informasi penerima</h2>
            <p className="mt-1 text-sm text-stone-500">
              Isi data yang benar agar pesanan bisa kami proses.
            </p>
          </div>
          {error && <ErrorState message={error} />}
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-stone-700">
              Nama lengkap
            </span>
            <input
              autoComplete="name"
              className="h-12 w-full rounded-xl border border-stone-200 px-4 text-sm outline-none transition focus:border-[#28785f] focus:ring-4 focus:ring-[#28785f]/10"
              maxLength={100}
              onChange={(event) =>
                setFields({ ...fields, name: event.target.value })
              }
              required
              value={fields.name}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-stone-700">
              Nomor WhatsApp
            </span>
            <input
              autoComplete="tel"
              className="h-12 w-full rounded-xl border border-stone-200 px-4 text-sm outline-none transition focus:border-[#28785f] focus:ring-4 focus:ring-[#28785f]/10"
              inputMode="tel"
              maxLength={20}
              onChange={(event) =>
                setFields({ ...fields, whatsapp: event.target.value })
              }
              pattern="[0-9+() -]{8,20}"
              placeholder="Contoh: 081234567890"
              required
              title="Masukkan nomor telepon yang valid."
              value={fields.whatsapp}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-stone-700">
              Alamat lengkap
            </span>
            <textarea
              autoComplete="street-address"
              className="min-h-28 w-full resize-y rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none transition focus:border-[#28785f] focus:ring-4 focus:ring-[#28785f]/10"
              maxLength={500}
              onChange={(event) =>
                setFields({ ...fields, address: event.target.value })
              }
              required
              value={fields.address}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-stone-700">
              Catatan <span className="font-normal text-stone-400">(opsional)</span>
            </span>
            <textarea
              className="min-h-20 w-full resize-y rounded-xl border border-stone-200 px-4 py-3 text-sm outline-none transition focus:border-[#28785f] focus:ring-4 focus:ring-[#28785f]/10"
              maxLength={500}
              onChange={(event) =>
                setFields({ ...fields, note: event.target.value })
              }
              placeholder="Pesan tambahan untuk penjual"
              value={fields.note}
            />
          </label>
          <button
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#28785f] px-4 text-sm font-bold text-white transition hover:bg-[#1d604c] disabled:cursor-wait disabled:opacity-60"
            disabled={loading}
            type="submit"
          >
            {loading ? (
              <>
                <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                Membuat pesanan...
              </>
            ) : (
              'Buat pesanan'
            )}
          </button>
          <p className="text-center text-xs leading-5 text-stone-400">
            Harga dan ketersediaan stok akan divalidasi kembali oleh server saat
            pesanan dibuat.
          </p>
        </form>

        <aside className="h-fit rounded-2xl border border-stone-100 bg-white p-5 sm:p-6">
          <h2 className="font-bold text-stone-900">Ringkasan pesanan</h2>
          <div className="mt-4 space-y-3">
            {items.map(({ product, quantity }) => (
              <div className="flex justify-between gap-3 text-sm" key={product.id}>
                <span className="min-w-0 text-stone-500">
                  <span className="line-clamp-1 text-stone-700">{product.name}</span>
                  <span className="text-xs">Jumlah {quantity}</span>
                </span>
                <span className="shrink-0 font-semibold text-stone-800">
                  {formatRupiah(product.price * quantity)}
                </span>
              </div>
            ))}
          </div>
          <div className="my-4 border-t border-dashed border-stone-200" />
          <div className="flex justify-between font-bold text-stone-900">
            <span>Subtotal sementara</span>
            <span>{formatRupiah(subtotal)}</span>
          </div>
          <p className="mt-2 text-xs leading-5 text-stone-400">
            Total resmi dihitung ulang di server. Biaya pengiriman dikonfirmasi
            oleh penjual.
          </p>
        </aside>
      </div>
    </div>
  )
}
