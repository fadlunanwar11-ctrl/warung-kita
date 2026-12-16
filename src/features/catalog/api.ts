import { demoProducts } from '../../data/demoProducts'
import { isSupabaseConfigured, supabase } from '../../lib/supabase'
import type { Product } from '../../types/store'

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

export async function getProducts(): Promise<Product[]> {
  if (!isSupabaseConfigured || !supabase) {
    return demoProducts
  }

  const { data, error } = await supabase
    .from('products')
    .select(
      'id, name, slug, description, price, stock, category, image_url, is_active, created_at',
    )
    .eq('is_active', true)
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(`Gagal memuat produk: ${error.message}`)
  }

  return (data as ProductRow[]).map(mapProduct)
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  if (!isSupabaseConfigured || !supabase) {
    return demoProducts.find((product) => product.slug === slug) ?? null
  }

  const { data, error } = await supabase
    .from('products')
    .select(
      'id, name, slug, description, price, stock, category, image_url, is_active, created_at',
    )
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle()

  if (error) {
    throw new Error(`Gagal memuat detail produk: ${error.message}`)
  }

  return data ? mapProduct(data as ProductRow) : null
}
