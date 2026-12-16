import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from 'react'
import { Link } from 'react-router-dom'
import { ErrorState, LoadingState } from '../components/Feedback'
import { Icon } from '../components/Icon'
import { formatDate, formatRupiah, makeSlug } from '../lib/format'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import type { Order, OrderItem, OrderStatus, Product } from '../types/store'

const orderStatuses: Array<{ value: OrderStatus; label: string }> = [
  { value: 'menunggu_bayar', label: 'Menunggu bayar' },
  { value: 'dibayar', label: 'Dibayar' },
  { value: 'dikirim', label: 'Dikirim' },
  { value: 'selesai', label: 'Selesai' },
  { value: 'batal', label: 'Batal' },
]

type ProductFormState = {
  id: string | null
  name: string
  price: string
  stock: string
  category: string
  description: string
  imageUrl: string
  imageFile: File | null
  isActive: boolean
}

const emptyProductForm: ProductFormState = {
  id: null,
  name: '',
  price: '',
  stock: '',
  category: '',
  description: '',
  imageUrl: '',
  imageFile: null,
  isActive: true,
}

type ProductRow = {
  id: string
  name: string
  slug: string
  description: string
  price: number
  stock: number
  category: string
  image_url: string | null
  is_active: boolean
  created_at: string
}

type OrderRow = Order & { order_items: OrderItem[] }

function mapProduct(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    price: Number(row.price),
    stock: row.stock,
    category: row.category,
    imageUrl: row.image_url,
    isActive: row.is_active,
    createdAt: row.created_at,
  }
}

export function AdminPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null)
  const [authorized, setAuthorized] = useState(false)
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured)
  const [loginLoading, setLoginLoading] = useState(false)
  const [pageError, setPageError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'products' | 'orders'>('products')
  const [products, setProducts] = useState<Product[]>([])
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [dataError, setDataError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [loadedKey, setLoadedKey] = useState<number | null>(null)
  const [form, setForm] = useState<ProductFormState>(emptyProductForm)
  const [savingProduct, setSavingProduct] = useState(false)
  const [savingOrderId, setSavingOrderId] = useState<string | null>(null)
  const [selectedStatuses, setSelectedStatuses] = useState<
    Record<string, OrderStatus>
  >({})
  const [notice, setNotice] = useState<string | null>(null)
  const dataLoading = authorized && loadedKey !== reloadKey

  const verifyAdmin = useCallback(async (userId: string) => {
    if (!supabase) return
    const { data, error } = await supabase
      .from('admin_users')
      .select('user_id')
      .eq('user_id', userId)
      .maybeSingle()

    if (error) {
      setPageError(`Tidak dapat memverifikasi akses admin. (${error.message})`)
      setAuthorized(false)
      return
    }

    setAuthorized(Boolean(data))
    if (!data) {
      setPageError('Akun ini tidak terdaftar sebagai admin toko.')
      await supabase.auth.signOut()
      setUser(null)
    } else {
      setPageError(null)
    }
  }, [])

  useEffect(() => {
    let active = true
    if (!supabase) return

    async function restoreSession() {
      const { data, error } = await supabase!.auth.getSession()
      if (!active) return
      if (error) {
        setPageError(`Sesi admin gagal dimuat. (${error.message})`)
        setAuthLoading(false)
        return
      }
      if (data.session?.user) {
        setUser({
          id: data.session.user.id,
          email: data.session.user.email,
        })
        await verifyAdmin(data.session.user.id)
      }
      if (active) setAuthLoading(false)
    }

    void restoreSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return
      if (session?.user) {
        setUser({ id: session.user.id, email: session.user.email })
        void verifyAdmin(session.user.id)
      } else {
        setUser(null)
        setAuthorized(false)
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [verifyAdmin])

  useEffect(() => {
    if (!authorized || !supabase) return
    let active = true

    async function loadAdminData() {
      const [productResult, orderResult, itemResult] = await Promise.all([
        supabase!.from('products').select('*').order('created_at', {
          ascending: false,
        }),
        supabase!.from('orders').select('*').order('created_at', {
          ascending: false,
        }),
        supabase!.from('order_items').select('*'),
      ])

      if (!active) return
      const failure =
        productResult.error ?? orderResult.error ?? itemResult.error
      if (failure) {
        setDataError(`Data admin gagal dimuat. (${failure.message})`)
        setLoadedKey(reloadKey)
        return
      }

      const productRows = (productResult.data ?? []) as ProductRow[]
      const orderRows = (orderResult.data ?? []) as Order[]
      const orderItems = (itemResult.data ?? []) as OrderItem[]
      const itemsByOrder = new Map<string, OrderItem[]>()
      for (const item of orderItems) {
        const current = itemsByOrder.get(item.order_id) ?? []
        current.push(item)
        itemsByOrder.set(item.order_id, current)
      }

      setProducts(productRows.map(mapProduct))
      setOrders(
        orderRows.map((order) => ({
          ...order,
          order_items: itemsByOrder.get(order.id) ?? [],
        })),
      )
      setDataError(null)
      setLoadedKey(reloadKey)
    }

    void loadAdminData()
    return () => {
      active = false
    }
  }, [authorized, reloadKey])

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) {
      setPageError('Supabase belum dikonfigurasi.')
      return
    }
    setLoginLoading(true)
    setPageError(null)
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    setLoginLoading(false)

    if (error) {
      setPageError(`Login gagal. Periksa email dan kata sandi. (${error.message})`)
      return
    }
    if (!data.user) {
      setPageError('Login berhasil tetapi data akun tidak ditemukan.')
      return
    }
    setUser({ id: data.user.id, email: data.user.email })
    await verifyAdmin(data.user.id)
  }

  async function handleLogout() {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) {
      setPageError(`Gagal keluar dari akun. (${error.message})`)
      return
    }
    setUser(null)
    setAuthorized(false)
    setForm(emptyProductForm)
  }

  function editProduct(product: Product) {
    setForm({
      id: product.id,
      name: product.name,
      price: String(product.price),
      stock: String(product.stock),
      category: product.category,
      description: product.description,
      imageUrl: product.imageUrl ?? '',
      imageFile: null,
      isActive: product.isActive,
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleSaveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    setSavingProduct(true)
    setNotice(null)
    setDataError(null)

    let imageUrl = form.imageUrl
    if (form.imageFile) {
      const safeName = form.imageFile.name.replace(/[^a-zA-Z0-9._-]/g, '-')
      const filePath = `${crypto.randomUUID()}-${safeName}`
      const { data: uploaded, error: uploadError } = await supabase.storage
        .from('product-images')
        .upload(filePath, form.imageFile, {
          contentType: form.imageFile.type,
          upsert: false,
        })

      if (uploadError) {
        setDataError(`Foto gagal diunggah. (${uploadError.message})`)
        setSavingProduct(false)
        return
      }
      imageUrl = supabase.storage
        .from('product-images')
        .getPublicUrl(uploaded.path).data.publicUrl
    }

    const record = {
      name: form.name.trim(),
      slug: makeSlug(form.name),
      description: form.description.trim(),
      price: Number(form.price),
      stock: Number(form.stock),
      category: form.category.trim(),
      image_url: imageUrl || null,
      is_active: form.isActive,
    }

    const result = form.id
      ? await supabase.from('products').update(record).eq('id', form.id)
      : await supabase.from('products').insert(record)

    setSavingProduct(false)
    if (result.error) {
      setDataError(`Produk gagal disimpan. (${result.error.message})`)
      return
    }

    setForm(emptyProductForm)
    setNotice(form.id ? 'Produk berhasil diperbarui.' : 'Produk berhasil ditambahkan.')
    setReloadKey((value) => value + 1)
  }

  async function deleteProduct(product: Product) {
    if (!supabase || !window.confirm(`Hapus produk “${product.name}”?`)) return
    setDataError(null)
    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', product.id)
    if (error) {
      setDataError(`Produk gagal dihapus. (${error.message})`)
      return
    }
    setNotice('Produk berhasil dihapus.')
    setReloadKey((value) => value + 1)
  }

  async function saveOrderStatus(order: OrderRow) {
    if (!supabase) return
    const status = selectedStatuses[order.id] ?? order.status
    setSavingOrderId(order.id)
    setDataError(null)
    const { error } = await supabase
      .from('orders')
      .update({ status })
      .eq('id', order.id)
    setSavingOrderId(null)
    if (error) {
      setDataError(`Status pesanan gagal diperbarui. (${error.message})`)
      return
    }
    setNotice(`Status pesanan ${order.order_code} berhasil diperbarui.`)
    setReloadKey((value) => value + 1)
  }

  if (authLoading) return <LoadingState label="Memeriksa sesi admin..." />

  if (!isSupabaseConfigured) {
    return (
      <AdminShell>
        <ErrorState message="Admin belum aktif. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di file .env, terapkan migrasi, lalu muat ulang aplikasi." />
        <Link className="mt-4 inline-block text-sm font-semibold text-[#28785f]" to="/">
          Kembali ke toko
        </Link>
      </AdminShell>
    )
  }

  if (!authorized || !user) {
    return (
      <AdminShell>
        <div className="mx-auto w-full max-w-md rounded-[1.75rem] border border-stone-100 bg-white p-6 shadow-sm sm:p-8">
          <Link className="text-sm font-semibold text-[#28785f]" to="/">
            ← Kembali ke toko
          </Link>
          <span className="mt-7 grid size-12 place-items-center rounded-2xl bg-[#eaf2ed] text-[#28785f]">
            <Icon className="size-6" name="user" />
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-stone-900">
            Masuk admin
          </h1>
          <p className="mt-1 text-sm leading-6 text-stone-500">
            Gunakan akun admin yang sudah ditambahkan melalui Supabase.
          </p>
          {pageError && (
            <div className="mt-5">
              <ErrorState message={pageError} />
            </div>
          )}
          <form className="mt-6 space-y-4" onSubmit={handleLogin}>
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-stone-700">
                Email
              </span>
              <input
                autoComplete="username"
                className="h-12 w-full rounded-xl border border-stone-200 px-4 text-sm outline-none focus:border-[#28785f] focus:ring-4 focus:ring-[#28785f]/10"
                onChange={(event) => setEmail(event.target.value)}
                required
                type="email"
                value={email}
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-stone-700">
                Kata sandi
              </span>
              <input
                autoComplete="current-password"
                className="h-12 w-full rounded-xl border border-stone-200 px-4 text-sm outline-none focus:border-[#28785f] focus:ring-4 focus:ring-[#28785f]/10"
                onChange={(event) => setPassword(event.target.value)}
                required
                type="password"
                value={password}
              />
            </label>
            <button
              className="h-12 w-full rounded-full bg-[#28785f] text-sm font-bold text-white transition hover:bg-[#1d604c] disabled:opacity-60"
              disabled={loginLoading}
              type="submit"
            >
              {loginLoading ? 'Memeriksa...' : 'Masuk'}
            </button>
            <p className="text-center text-xs text-stone-400">
              Pendaftaran akun publik tidak tersedia.
            </p>
          </form>
        </div>
      </AdminShell>
    )
  }

  return (
    <AdminShell>
      <div className="mx-auto max-w-6xl">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#28785f]">
              Panel toko
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
              Halo, {user.email?.split('@')[0] ?? 'Admin'}
            </h1>
          </div>
          <button
            className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-stone-600 ring-1 ring-stone-200 hover:text-red-700"
            onClick={() => void handleLogout()}
            type="button"
          >
            <Icon className="size-4" name="logout" /> Keluar
          </button>
        </header>

        <div className="mb-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[#263d33] p-4 text-white sm:p-5">
            <p className="text-xs text-white/65">Total produk</p>
            <p className="mt-1 text-2xl font-bold">{products.length}</p>
          </div>
          <div className="rounded-2xl bg-[#eaf2ed] p-4 text-[#245e4b] sm:p-5">
            <p className="text-xs text-[#245e4b]/70">Total pesanan</p>
            <p className="mt-1 text-2xl font-bold">{orders.length}</p>
          </div>
        </div>

        <div className="mb-5 flex gap-2 rounded-2xl bg-[#eeede8] p-1.5">
          <button
            aria-pressed={activeTab === 'products'}
            className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              activeTab === 'products'
                ? 'bg-white text-[#28785f] shadow-sm'
                : 'text-stone-500'
            }`}
            onClick={() => setActiveTab('products')}
            type="button"
          >
            Produk
          </button>
          <button
            aria-pressed={activeTab === 'orders'}
            className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              activeTab === 'orders'
                ? 'bg-white text-[#28785f] shadow-sm'
                : 'text-stone-500'
            }`}
            onClick={() => setActiveTab('orders')}
            type="button"
          >
            Pesanan
          </button>
        </div>

        {notice && (
          <p className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
            {notice}
          </p>
        )}
        {dataError && (
          <div className="mb-4">
            <ErrorState message={dataError} />
          </div>
        )}
        {pageError && (
          <div className="mb-4">
            <ErrorState message={pageError} />
          </div>
        )}
        {dataLoading ? (
          <LoadingState label="Memuat data toko..." />
        ) : activeTab === 'products' ? (
          <div className="grid items-start gap-5 lg:grid-cols-[350px_1fr]">
            <form
              className="space-y-4 rounded-2xl border border-stone-100 bg-white p-5"
              onSubmit={handleSaveProduct}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-bold text-stone-900">
                    {form.id ? 'Edit produk' : 'Tambah produk'}
                  </h2>
                  <p className="mt-1 text-xs text-stone-400">
                    Informasi yang tampil di toko.
                  </p>
                </div>
                {form.id && (
                  <button
                    className="text-xs font-semibold text-stone-500 hover:text-red-700"
                    onClick={() => setForm(emptyProductForm)}
                    type="button"
                  >
                    Batal edit
                  </button>
                )}
              </div>
              <AdminInput
                label="Nama produk"
                maxLength={120}
                onChange={(value) => setForm({ ...form, name: value })}
                required
                value={form.name}
              />
              <div className="grid grid-cols-2 gap-3">
                <AdminInput
                  label="Harga (Rupiah)"
                  min="0"
                  onChange={(value) => setForm({ ...form, price: value })}
                  required
                  step="1"
                  type="number"
                  value={form.price}
                />
                <AdminInput
                  label="Stok"
                  min="0"
                  onChange={(value) => setForm({ ...form, stock: value })}
                  required
                  step="1"
                  type="number"
                  value={form.stock}
                />
              </div>
              <AdminInput
                label="Kategori"
                maxLength={80}
                onChange={(value) => setForm({ ...form, category: value })}
                required
                value={form.category}
              />
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-stone-600">
                  Deskripsi
                </span>
                <textarea
                  className="min-h-24 w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-[#28785f]"
                  maxLength={3000}
                  onChange={(event) =>
                    setForm({ ...form, description: event.target.value })
                  }
                  required
                  value={form.description}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-stone-600">
                  Foto produk
                </span>
                <input
                  accept="image/jpeg,image/png,image/webp"
                  className="block w-full rounded-xl border border-stone-200 p-2 text-xs text-stone-500 file:mr-3 file:rounded-lg file:border-0 file:bg-[#eaf2ed] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#28785f]"
                  onChange={(event) =>
                    setForm({
                      ...form,
                      imageFile: event.target.files?.[0] ?? null,
                    })
                  }
                  type="file"
                />
              </label>
              {form.imageUrl && !form.imageFile && (
                <img
                  alt="Foto produk saat ini"
                  className="h-32 w-full rounded-xl object-cover"
                  src={form.imageUrl}
                />
              )}
              <label className="flex items-center gap-2 text-sm text-stone-600">
                <input
                  checked={form.isActive}
                  className="size-4 accent-[#28785f]"
                  onChange={(event) =>
                    setForm({ ...form, isActive: event.target.checked })
                  }
                  type="checkbox"
                />
                Tampilkan produk di toko
              </label>
              <button
                className="h-11 w-full rounded-full bg-[#28785f] text-sm font-bold text-white transition hover:bg-[#1d604c] disabled:opacity-60"
                disabled={savingProduct}
                type="submit"
              >
                {savingProduct
                  ? 'Menyimpan...'
                  : form.id
                    ? 'Simpan perubahan'
                    : 'Tambah produk'}
              </button>
            </form>

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-stone-900">Daftar produk</h2>
                <span className="text-xs text-stone-400">
                  {products.length} produk
                </span>
              </div>
              {products.length === 0 ? (
                <div className="rounded-2xl bg-white p-6 text-center text-sm text-stone-500">
                  Belum ada produk. Tambahkan produk pertamamu.
                </div>
              ) : (
                products.map((product) => (
                  <article
                    className="flex gap-3 rounded-2xl border border-stone-100 bg-white p-3 sm:gap-4 sm:p-4"
                    key={product.id}
                  >
                    <div className="size-20 shrink-0 overflow-hidden rounded-xl bg-stone-100 sm:size-24">
                      {product.imageUrl ? (
                        <img
                          alt={product.name}
                          className="size-full object-cover"
                          src={product.imageUrl}
                        />
                      ) : (
                        <span className="grid size-full place-items-center text-stone-300">
                          <Icon className="size-7" name="box" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold text-stone-800">
                          {product.name}
                        </p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            product.isActive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-stone-100 text-stone-500'
                          }`}
                        >
                          {product.isActive ? 'Aktif' : 'Disembunyikan'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-stone-400">{product.category}</p>
                      <p className="mt-2 text-sm font-bold text-[#28785f]">
                        {formatRupiah(product.price)}
                      </p>
                      <p className="text-xs text-stone-500">Stok {product.stock}</p>
                    </div>
                    <div className="flex shrink-0 flex-col gap-1">
                      <button
                        aria-label={`Edit ${product.name}`}
                        className="grid size-9 place-items-center rounded-full text-stone-500 hover:bg-[#eaf2ed] hover:text-[#28785f]"
                        onClick={() => editProduct(product)}
                        type="button"
                      >
                        <Icon className="size-4" name="edit" />
                      </button>
                      <button
                        aria-label={`Hapus ${product.name}`}
                        className="grid size-9 place-items-center rounded-full text-stone-400 hover:bg-red-50 hover:text-red-600"
                        onClick={() => void deleteProduct(product)}
                        type="button"
                      >
                        <Icon className="size-4" name="trash" />
                      </button>
                    </div>
                  </article>
                ))
              )}
            </section>
          </div>
        ) : (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-stone-900">Daftar pesanan</h2>
              <span className="text-xs text-stone-400">{orders.length} pesanan</span>
            </div>
            {orders.length === 0 ? (
              <div className="rounded-2xl bg-white p-8 text-center text-sm text-stone-500">
                Belum ada pesanan masuk.
              </div>
            ) : (
              orders.map((order) => (
                <article
                  className="rounded-2xl border border-stone-100 bg-white p-4 sm:p-5"
                  key={order.id}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-sm font-bold tracking-wider text-[#28785f]">
                        {order.order_code}
                      </p>
                      <p className="mt-1 text-xs text-stone-400">
                        {formatDate(order.created_at)}
                      </p>
                    </div>
                    <p className="text-base font-bold text-stone-900">
                      {formatRupiah(order.total_amount)}
                    </p>
                  </div>
                  <div className="mt-4 grid gap-2 rounded-xl bg-[#f7f6f2] p-3 text-sm sm:grid-cols-2">
                    <p className="font-semibold text-stone-800">
                      {order.customer_name}
                    </p>
                    <p className="text-stone-500">{order.whatsapp}</p>
                    <p className="text-stone-500 sm:col-span-2">{order.address}</p>
                    {order.note && (
                      <p className="text-stone-500 sm:col-span-2">
                        Catatan: {order.note}
                      </p>
                    )}
                  </div>
                  <div className="mt-3 space-y-1">
                    {order.order_items.map((item) => (
                      <p
                        className="text-xs text-stone-500"
                        key={item.id}
                      >
                        {item.product_name} × {item.quantity} ·{' '}
                        {formatRupiah(item.subtotal)}
                      </p>
                    ))}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
                    <label className="flex items-center gap-2 text-xs font-semibold text-stone-500">
                      Status
                      <select
                        className="h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm font-semibold text-stone-700 outline-none focus:border-[#28785f]"
                        onChange={(event) =>
                          setSelectedStatuses({
                            ...selectedStatuses,
                            [order.id]: event.target.value as OrderStatus,
                          })
                        }
                        value={selectedStatuses[order.id] ?? order.status}
                      >
                        {orderStatuses.map((status) => (
                          <option key={status.value} value={status.value}>
                            {status.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      className="rounded-full bg-[#28785f] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1d604c] disabled:opacity-50"
                      disabled={
                        savingOrderId === order.id ||
                        (selectedStatuses[order.id] ?? order.status) ===
                          order.status
                      }
                      onClick={() => void saveOrderStatus(order)}
                      type="button"
                    >
                      {savingOrderId === order.id
                        ? 'Menyimpan...'
                        : 'Simpan status'}
                    </button>
                  </div>
                </article>
              ))
            )}
          </section>
        )}
      </div>
    </AdminShell>
  )
}

function AdminInput({
  label,
  value,
  onChange,
  required = false,
  type = 'text',
  min,
  step,
  maxLength,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  type?: string
  min?: string
  step?: string
  maxLength?: number
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-stone-600">
        {label}
      </span>
      <input
        className="h-11 w-full rounded-xl border border-stone-200 px-3 text-sm outline-none focus:border-[#28785f] focus:ring-4 focus:ring-[#28785f]/10"
        maxLength={maxLength}
        min={min}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        step={step}
        type={type}
        value={value}
      />
    </label>
  )
}

function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#faf9f6] px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-6xl">{children}</div>
    </div>
  )
}
