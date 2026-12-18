import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingState } from '../components/Feedback'
import { Icon } from '../components/Icon'
import { formatDate, formatRupiah } from '../lib/format'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import type { OrderStatus, OrderStatusResult } from '../types/store'

const statusDetails: Record<OrderStatus, { label: string; tone: string }> = {
  menunggu_bayar: {
    label: 'Menunggu pembayaran',
    tone: 'bg-amber-50 text-amber-800',
  },
  dibayar: { label: 'Sudah dibayar', tone: 'bg-blue-50 text-blue-800' },
  dikirim: { label: 'Sedang dikirim', tone: 'bg-violet-50 text-violet-800' },
  selesai: { label: 'Pesanan selesai', tone: 'bg-emerald-50 text-emerald-800' },
  batal: { label: 'Pesanan dibatalkan', tone: 'bg-stone-100 text-stone-600' },
}

export function OrderStatusPage() {
  const [searchParams] = useSearchParams()
  const initialCode = searchParams.get('kode') ?? ''
  const [code, setCode] = useState(initialCode)
  const [result, setResult] = useState<OrderStatusResult | null>(null)
  const [searched, setSearched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (initialCode) {
      void lookupOrder(initialCode)
    }
    // The initial URL parameter is intentionally read once on page entry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function lookupOrder(orderCode: string) {
    setLoading(true)
    setError(null)
    setResult(null)
    setSearched(true)

    if (!isSupabaseConfigured || !supabase) {
      setError('Cek status pesanan aktif setelah Supabase dikonfigurasi.')
      setLoading(false)
      return
    }

    const { data, error: rpcError } = await supabase.rpc(
      'check_order_status',
      { p_order_code: orderCode.trim().toUpperCase() },
    )
    setLoading(false)

    if (rpcError) {
      setError(`Status pesanan gagal dimuat. (${rpcError.message})`)
      return
    }

    const rows = (data ?? []) as OrderStatusResult[]
    setResult(rows[0] ?? null)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void lookupOrder(code)
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#eaf2ed] text-[#28785f]">
          <Icon className="size-6" name="box" />
        </span>
        <p className="mt-4 text-xs font-bold uppercase tracking-[.16em] text-[#28785f]">
          Lacak pesanan
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
          Pesananmu sampai mana?
        </h1>
        <p className="mt-2 text-sm text-stone-500">
          Masukkan kode pesanan yang kamu terima setelah checkout.
        </p>
      </div>
      <form
        className="flex gap-2 rounded-2xl border border-stone-100 bg-white p-2 sm:p-3"
        onSubmit={handleSubmit}
      >
        <input
          aria-label="Kode pesanan"
          autoCapitalize="characters"
          className="min-w-0 flex-1 rounded-xl bg-transparent px-3 text-sm font-mono uppercase tracking-wide outline-none placeholder:font-sans placeholder:tracking-normal"
          maxLength={32}
          onChange={(event) => setCode(event.target.value)}
          placeholder="Contoh: A1B2C3D4E5F6"
          required
          value={code}
        />
        <button
          className="flex h-11 shrink-0 items-center gap-2 rounded-xl bg-[#28785f] px-4 text-sm font-bold text-white transition hover:bg-[#1d604c] disabled:opacity-60"
          disabled={loading}
          type="submit"
        >
          {loading ? 'Mencari...' : 'Cek status'}
        </button>
      </form>

      <div className="mt-5">
        {loading && <LoadingState label="Mencari pesanan..." />}
        {error && <ErrorState message={error} />}
        {!loading && searched && !error && !result && (
          <EmptyState
            message="Periksa kembali kode pesanan dan pastikan tidak ada spasi yang tertinggal."
            title="Pesanan tidak ditemukan"
          />
        )}
        {result && (
          <section className="overflow-hidden rounded-2xl border border-stone-100 bg-white">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 p-5 sm:p-6">
              <div>
                <p className="text-xs text-stone-400">Kode pesanan</p>
                <p className="mt-1 font-mono font-bold tracking-wider text-stone-900">
                  {result.order_code}
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                  statusDetails[result.status]?.tone ?? 'bg-stone-100 text-stone-700'
                }`}
              >
                {statusDetails[result.status]?.label ?? result.status}
              </span>
            </div>
            <div className="p-5 sm:p-6">
              <div className="flex items-center gap-3 rounded-xl bg-[#f5f4ef] p-4">
                <Icon className="size-5 shrink-0 text-[#28785f]" name="clock" />
                <div>
                  <p className="text-xs text-stone-500">Pesanan dibuat</p>
                  <p className="mt-0.5 text-sm font-semibold text-stone-800">
                    {formatDate(result.created_at)}
                  </p>
                </div>
              </div>
              <div className="mt-4 rounded-xl border border-stone-100 p-4">
                <p className="text-xs text-stone-500">Status pembayaran QRIS</p>
                <p className={`mt-1 text-sm font-semibold ${result.payment_status === 'paid' ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {result.payment_status === 'paid' ? 'Pembayaran berhasil diterima' : result.payment_status === 'expired' ? 'QRIS kedaluwarsa' : result.payment_status === 'failed' ? 'Pembayaran gagal' : 'Menunggu pembayaran'}
                </p>
                {result.paid_at && <p className="mt-1 text-xs text-stone-400">Dibayar pada {formatDate(result.paid_at)}</p>}
              </div>
              <h2 className="mt-5 font-bold text-stone-900">Rincian produk</h2>
              <div className="mt-3 space-y-3">
                {result.items.map((item, index) => (
                  <div
                    className="flex justify-between gap-4 text-sm"
                    key={`${item.product_name}-${index}`}
                  >
                    <span className="text-stone-500">
                      {item.product_name} <span className="text-stone-400">× {item.quantity}</span>
                    </span>
                    <span className="shrink-0 font-medium text-stone-800">
                      {formatRupiah(item.subtotal)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="my-4 border-t border-dashed border-stone-200" />
              <div className="flex justify-between font-bold text-stone-900">
                <span>Total pesanan</span>
                <span>{formatRupiah(result.total_amount)}</span>
              </div>
            </div>
          </section>
        )}
      </div>
      <p className="mt-5 text-center text-xs leading-5 text-stone-400">
        Kode pesanan bersifat pribadi. Bagikan hanya kepada orang yang kamu
        percaya.
      </p>
      <div className="mt-5 text-center">
        <Link className="text-sm font-semibold text-[#28785f] hover:underline" to="/">
          Kembali ke toko
        </Link>
      </div>
    </div>
  )
}
