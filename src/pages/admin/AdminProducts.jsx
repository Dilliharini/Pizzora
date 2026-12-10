import { useCallback, useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Drumstick, Leaf, PackagePlus, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import AdminLayout from '../../components/admin/AdminLayout'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import PizzaImage from '../../components/ui/PizzaImage'
import { useInventory } from '../../context/InventoryContext'
import { invalidateProductsCache } from '../../hooks/useProducts'
import { productService } from '../../services/productService'

const inputClass =
  'h-11 w-full rounded-xl border border-line bg-bg-secondary px-4 text-sm text-cream outline-none transition-colors placeholder:text-muted/60 focus:border-accent'
const labelClass = 'mb-1.5 block text-sm font-semibold text-cream'
const productTags = ['Bestseller', 'Popular']

function ProductForm({ product, categories, saving, onCancel, onSave }) {
  const [form, setForm] = useState(() => ({
    name: product?.name ?? '',
    description: product?.description ?? '',
    price: product ? String(product.price) : '',
    category: categories.find((category) =>
      category.name.toLowerCase() === String(product?.category ?? '').toLowerCase()
    )?.id ?? categories[0]?.id ?? '',
    veg: product?.veg ?? true,
    image: product?.image ?? '',
    tags: product?.tags ?? [],
    stockQuantity: String(product?.stockQuantity ?? 0),
    lowStockThreshold: String(product?.lowStockThreshold ?? 5),
    isAvailable: product?.isAvailable ?? true,
  }))
  const [formError, setFormError] = useState('')

  const change = (field) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value
    setForm((current) => ({ ...current, [field]: value }))
  }
  const toggleTag = (tag) => {
    setForm((current) => ({
      ...current,
      tags: current.tags.includes(tag)
        ? current.tags.filter((value) => value !== tag)
        : [...current.tags, tag],
    }))
  }

  const submit = async (event) => {
    event.preventDefault()
    const price = Number(form.price)
    const stockQuantity = Number(form.stockQuantity)
    const lowStockThreshold = Number(form.lowStockThreshold)
    if (!Number.isFinite(price) || price < 0) {
      setFormError('Enter a valid non-negative price.')
      return
    }
    if (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0 ||
      !Number.isSafeInteger(lowStockThreshold) || lowStockThreshold < 0) {
      setFormError('Stock and low-stock threshold must be non-negative whole numbers.')
      return
    }
    if (!form.category) {
      setFormError('Choose a product category.')
      return
    }

    setFormError('')
    const data = {
      name: form.name.trim(),
      description: form.description.trim(),
      price,
      category: form.category,
      veg: form.veg,
      image: form.image.trim(),
      tags: form.tags,
      isAvailable: form.isAvailable,
    }
    if (!product) {
      data.stockQuantity = stockQuantity
      data.lowStockThreshold = lowStockThreshold
    } else {
      if (stockQuantity !== product.stockQuantity) data.stockQuantity = stockQuantity
      if (lowStockThreshold !== product.lowStockThreshold) data.lowStockThreshold = lowStockThreshold
    }
    await onSave(data)
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className={labelClass} htmlFor="product-name">Product name</label>
          <input id="product-name" className={inputClass} value={form.name} onChange={change('name')}
            minLength="2" maxLength="100" required autoFocus placeholder="e.g. Truffle Mushroom" />
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass} htmlFor="product-description">Description</label>
          <textarea id="product-description" className={`${inputClass} h-24 resize-y py-3`}
            value={form.description} onChange={change('description')} maxLength="500" required
            placeholder="Describe the pizza and its toppings." />
        </div>
        <div>
          <label className={labelClass} htmlFor="product-price">Price (₹)</label>
          <input id="product-price" className={inputClass} type="number" min="0" max="100000" step="0.01"
            value={form.price} onChange={change('price')} required />
        </div>
        <div>
          <label className={labelClass} htmlFor="product-category">Category</label>
          <select id="product-category" className={inputClass} value={form.category} onChange={change('category')} required>
            <option value="" disabled>Select a category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <span className={labelClass}>Dietary type</span>
          <div className="flex flex-wrap gap-3">
            {[{ value: true, label: 'Vegetarian', Icon: Leaf }, { value: false, label: 'Non-Vegetarian', Icon: Drumstick }].map(({ value, label, Icon }) => (
              <button key={label} type="button" onClick={() => setForm((current) => ({ ...current, veg: value }))}
                aria-pressed={form.veg === value}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${form.veg === value ? 'border-accent bg-accent/10 text-cream' : 'border-line text-muted hover:text-cream'}`}>
                <Icon size={16} /> {label}
              </button>
            ))}
          </div>
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass} htmlFor="product-image">Image URL</label>
          <input id="product-image" className={inputClass} type="url" maxLength="500" value={form.image}
            onChange={change('image')} placeholder="https://…" />
        </div>
        <fieldset className="sm:col-span-2">
          <legend className={labelClass}>Product labels</legend>
          <div className="flex flex-wrap gap-3">
            {productTags.map((tag) => (
              <label key={tag} className="flex cursor-pointer items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm text-cream">
                <input type="checkbox" checked={form.tags.includes(tag)} onChange={() => toggleTag(tag)}
                  className="accent-[#e94b32]" />
                {tag}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label className={labelClass} htmlFor="product-stock">Initial stock quantity</label>
          <input id="product-stock" className={inputClass} type="number" min="0" step="1"
            value={form.stockQuantity} onChange={change('stockQuantity')} required />
        </div>
        <div>
          <label className={labelClass} htmlFor="product-threshold">Low-stock threshold</label>
          <input id="product-threshold" className={inputClass} type="number" min="0" step="1"
            value={form.lowStockThreshold} onChange={change('lowStockThreshold')} required />
        </div>
        <label className="sm:col-span-2 flex items-center gap-3 rounded-xl border border-line bg-bg-secondary px-4 py-3 text-sm font-medium text-cream">
          <input type="checkbox" checked={form.isAvailable} onChange={change('isAvailable')}
            className="size-4 accent-[#e94b32]" />
          Available on the customer menu
        </label>
      </div>
      {formError && <p role="alert" className="text-sm text-accent">{formError}</p>}
      <div className="flex justify-end gap-3 border-t border-line pt-5">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={saving || categories.length === 0}>
          {saving ? 'Saving…' : product ? 'Save Changes' : 'Create Product'}
        </Button>
      </div>
    </form>
  )
}

function ProductCard({ product, onEdit, onDeactivate }) {
  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-bg-secondary">
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:p-5">
        <div className="h-28 w-full shrink-0 overflow-hidden rounded-2xl bg-card sm:size-28">
          <PizzaImage src={product.image} alt={product.name} className="h-full w-full object-cover" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="break-words font-display text-lg font-semibold text-cream">{product.name}</h2>
              <p className="mt-1 text-sm text-muted">{product.category}</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${product.isAvailable ? 'bg-emerald-400/10 text-emerald-400' : 'bg-white/8 text-muted'}`}>
              {product.isAvailable ? 'Available' : 'Inactive'}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <span className="font-display font-bold text-cream">₹{Number(product.price).toFixed(2)}</span>
            <span className={product.veg ? 'text-emerald-400' : 'text-accent-warm'}>
              {product.veg ? 'Vegetarian' : 'Non-Vegetarian'}
            </span>
            <span className="text-muted">Stock: {product.stockQuantity}</span>
            <span className="text-muted">Low stock at: {product.lowStockThreshold}</span>
          </div>
          {product.tags?.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {product.tags.map((tag) => (
                <span key={tag} className="rounded-full border border-line px-2.5 py-1 text-xs text-muted">{tag}</span>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="flex justify-end gap-2 border-t border-line px-4 py-3 sm:px-5">
        <Button variant="secondary" className="px-4 py-2 text-xs" onClick={() => onEdit(product)}>
          <Pencil size={14} /> Edit
        </Button>
        <Button variant="ghost" className="px-4 py-2 text-xs text-accent" disabled={!product.isAvailable}
          onClick={() => onDeactivate(product)} aria-label={`Deactivate ${product.name}`}>
          <Trash2 size={14} /> Deactivate
        </Button>
      </div>
    </article>
  )
}

export default function AdminProducts() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [editing, setEditing] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const { refresh: refreshInventory } = useInventory()

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const [productList, categoryList] = await Promise.all([
        productService.getAdminProducts(),
        productService.getCategories(),
      ])
      setProducts(productList)
      setCategories(categoryList)
      return true
    } catch (error) {
      setLoadError(error.message || 'Could not load products.')
      return false
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filteredProducts = useMemo(() => {
    const search = query.trim().toLowerCase()
    if (!search) return products
    return products.filter((product) =>
      `${product.name} ${product.category}`.toLowerCase().includes(search)
    )
  }, [products, query])

  const openNew = () => {
    setEditing(null)
    setModalOpen(true)
  }
  const openEdit = (product) => {
    setEditing(product)
    setModalOpen(true)
  }

  const updateRelatedViews = async () => {
    invalidateProductsCache()
    try {
      await refreshInventory()
    } catch (error) {
      toast.error(`Product saved, but inventory refresh failed: ${error.message}`)
    }
  }

  const save = async (data) => {
    setSaving(true)
    try {
      if (editing) await productService.updateProduct(editing.id, data)
      else await productService.createProduct(data)
      const loaded = await load()
      await updateRelatedViews()
      if (loaded) toast.success(editing ? 'Product updated' : 'Product created')
      else toast.error('The product was saved, but the product list could not be refreshed.')
      setModalOpen(false)
    } catch (error) {
      toast.error(error.message || 'Could not save product.')
    } finally {
      setSaving(false)
    }
  }

  const deactivate = async (product) => {
    const confirmed = window.confirm(
      `Deactivate ${product.name}? It will be removed from the customer menu, while existing order history and inventory records are preserved.`
    )
    if (!confirmed) return
    try {
      await productService.deactivateProduct(product.id)
      const loaded = await load()
      await updateRelatedViews()
      if (loaded) toast.success(`${product.name} deactivated`)
      else toast.error('The product was deactivated, but the product list could not be refreshed.')
    } catch (error) {
      toast.error(error.message || 'Could not deactivate product.')
    }
  }

  return (
    <AdminLayout
      title="Products"
      subtitle="Manage your customer menu and product availability"
      actions={(
        <Button onClick={openNew} className="px-4 py-2.5">
          <Plus size={16} /> <span className="hidden sm:inline">Add New Product</span><span className="sm:hidden">Add</span>
        </Button>
      )}
    >
      <div className="mb-6 flex flex-col gap-4 rounded-3xl border border-line bg-bg-secondary p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-display text-xl font-semibold text-cream">{products.length} products</p>
          <p className="mt-1 text-sm text-muted">Product stock is shared with the Inventory page.</p>
        </div>
        <label className="relative w-full sm:max-w-sm">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input className={`${inputClass} rounded-full pl-11`} value={query} onChange={(event) => setQuery(event.target.value)}
            placeholder="Search products…" aria-label="Search products" />
        </label>
      </div>

      {loading ? (
        <div className="rounded-3xl border border-line bg-bg-secondary p-12 text-center text-sm text-muted" role="status">
          Loading products…
        </div>
      ) : loadError ? (
        <div className="rounded-3xl border border-accent/30 bg-accent/5 p-8 text-center">
          <p role="alert" className="text-sm text-accent">{loadError}</p>
          <Button className="mt-4" onClick={load}>Try Again</Button>
        </div>
      ) : filteredProducts.length === 0 ? (
        <EmptyState
          icon={PackagePlus}
          title={query ? 'No matching products' : 'No products yet'}
          text={query ? 'Try another search term.' : 'Add a product to make it available in your customer menu.'}
          action={!query && <Button onClick={openNew}><Plus size={16} /> Add New Product</Button>}
        />
      ) : (
        <div className="grid items-stretch gap-4 xl:grid-cols-2">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} onEdit={openEdit} onDeactivate={deactivate} />
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => !saving && setModalOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Add New Product'} wide>
        {categories.length === 0 ? (
          <p className="rounded-xl border border-accent/30 bg-accent/5 p-4 text-sm text-accent">
            Add an active category before creating a product.
          </p>
        ) : (
          <ProductForm
            key={editing?.id ?? 'new'}
            product={editing}
            categories={categories}
            saving={saving}
            onCancel={() => setModalOpen(false)}
            onSave={save}
          />
        )}
      </Modal>
    </AdminLayout>
  )
}
