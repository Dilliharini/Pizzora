import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { Package, Pencil, Search, TriangleAlert, CircleCheck, RotateCcw } from 'lucide-react'
import AdminLayout from '../../components/admin/AdminLayout'
import StockBadge from '../../components/admin/StockBadge'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import { useInventory } from '../../context/InventoryContext'

const STATUSES = ['All', 'In Stock', 'Low Stock', 'Out of Stock']
const inputCls =
  'h-11 w-full rounded-xl border border-line bg-card px-4 text-sm text-cream placeholder:text-muted/60 outline-none transition-colors focus:border-accent'
const labelCls = 'mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted'

function InventoryForm({ item, onCancel, onSave, saving }) {
  const [stockQuantity, setStockQuantity] = useState(String(item.quantity))
  const [lowStockThreshold, setLowStockThreshold] = useState(String(item.threshold))
  const [error, setError] = useState('')

  const submit = async (event) => {
    event.preventDefault()
    const quantity = Number(stockQuantity)
    const threshold = Number(lowStockThreshold)
    if (!Number.isSafeInteger(quantity) || quantity < 0 ||
      !Number.isSafeInteger(threshold) || threshold < 0) {
      setError('Enter non-negative whole-number quantities.')
      return
    }
    setError('')
    await onSave({ quantity, threshold })
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <p className="rounded-2xl border border-line bg-card p-4 text-sm text-muted">
        Stock tracks completed menu products only. Custom pizza ingredients are not inventory-tracked.
      </p>
      <div>
        <label className={labelCls} htmlFor="inventory-stock">Current stock (pizzas)</label>
        <input id="inventory-stock" type="number" min="0" step="1" value={stockQuantity}
          onChange={(event) => setStockQuantity(event.target.value)} className={inputCls} />
      </div>
      <div>
        <label className={labelCls} htmlFor="inventory-threshold">Low-stock threshold</label>
        <input id="inventory-threshold" type="number" min="0" step="1" value={lowStockThreshold}
          onChange={(event) => setLowStockThreshold(event.target.value)} className={inputCls} />
      </div>
      {error && <p role="alert" className="text-sm text-accent">{error}</p>}
      <div className="flex justify-end gap-3 border-t border-line pt-5">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save Inventory'}</Button>
      </div>
    </form>
  )
}

export default function AdminInventory() {
  const { items, loading, error, refresh, updateItem, stockStatus, lowStockItems, outOfStockItems } = useInventory()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('All')
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)

  const withStatus = useMemo(
    () => items.map((item) => ({ ...item, status: stockStatus(item) })),
    [items, stockStatus]
  )
  const filtered = withStatus.filter((item) =>
    (status === 'All' || item.status === status) &&
    (!query || item.name.toLowerCase().includes(query.toLowerCase()))
  )
  const counts = {
    All: withStatus.length,
    'In Stock': withStatus.filter((item) => item.status === 'In Stock').length,
    'Low Stock': withStatus.filter((item) => item.status === 'Low Stock').length,
    'Out of Stock': withStatus.filter((item) => item.status === 'Out of Stock').length,
  }
  const attentionIds = new Set([...lowStockItems, ...outOfStockItems].map((item) => item.id))
  const attention = withStatus.filter((item) => attentionIds.has(item.id))
  const cards = [
    { label: 'Catalog Products', value: counts.All, filter: 'All', icon: Package, tone: 'text-cream bg-white/8' },
    { label: 'In Stock', value: counts['In Stock'], filter: 'In Stock', icon: CircleCheck, tone: 'text-emerald-400 bg-emerald-400/12' },
    { label: 'Low Stock', value: counts['Low Stock'], filter: 'Low Stock', icon: TriangleAlert, tone: 'text-accent-warm bg-accent-warm/12' },
    { label: 'Out of Stock', value: counts['Out of Stock'], filter: 'Out of Stock', icon: TriangleAlert, tone: 'text-red-400 bg-red-400/12' },
  ]

  const save = async (patch) => {
    setSaving(true)
    try {
      await updateItem(editing.id, patch)
      toast.success(`${editing.name} inventory updated`)
      setEditing(null)
    } catch (requestError) {
      toast.error(requestError.message || 'Could not update inventory.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminLayout title="Inventory" subtitle="Catalog-product stock and reorder thresholds">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {cards.map(({ label, value, filter, icon: Icon, tone }, index) => (
          <motion.button key={label} type="button" onClick={() => setStatus(filter)}
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.06 }}
            className={`rounded-3xl border bg-bg-secondary p-5 text-left transition-colors hover:border-accent/40 ${status === filter ? 'border-accent/60' : 'border-line'}`}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-widest text-muted">{label}</p>
              <span className={`grid size-9 place-items-center rounded-xl ${tone}`}><Icon size={17} /></span>
            </div>
            <p className="mt-2 font-display text-3xl font-bold text-cream">{value}</p>
          </motion.button>
        ))}
      </div>

      <section className="mt-6 rounded-3xl border border-line bg-bg-secondary p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2.5 font-display text-lg font-semibold text-cream">
            <TriangleAlert size={18} className="text-accent-warm" /> Low-stock & out-of-stock
          </h2>
          <span className="text-xs font-bold uppercase tracking-widest text-muted">{attention.length} need attention</span>
        </div>
        {attention.length === 0 ? (
          <p className="mt-4 flex items-center gap-2 text-sm text-emerald-400"><CircleCheck size={16} /> All products are above threshold.</p>
        ) : (
          <ul className="mt-4 grid gap-3 lg:grid-cols-2">
            {attention.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card px-4 py-3">
                <div>
                  <p className="text-sm font-bold text-cream">{item.name}</p>
                  <p className="mt-0.5 text-xs text-muted">{item.quantity} pizzas left · threshold {item.threshold}</p>
                </div>
                <StockBadge status={item.status} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6 flex flex-col gap-3 rounded-3xl border border-line bg-bg-secondary p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input value={query} onChange={(event) => setQuery(event.target.value)}
            placeholder="Search products..." aria-label="Search inventory"
            className={`${inputCls} rounded-full pl-11`} />
        </div>
        <Button variant="secondary" onClick={() => refresh().catch(() => {})}>
          <RotateCcw size={15} /> Refresh
        </Button>
      </div>

      {loading ? (
        <div className="mt-6 rounded-3xl border border-line bg-bg-secondary p-12 text-center text-sm text-muted" aria-busy="true">
          Loading product inventory…
        </div>
      ) : error ? (
        <div className="mt-6">
          <EmptyState icon={TriangleAlert} title="Inventory could not be loaded" text={error}
            action={<Button onClick={() => refresh().catch(() => {})}>Try Again</Button>} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-6">
          <EmptyState icon={Package} title="No products match" text="Try another search or stock filter." />
        </div>
      ) : (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          className="mt-6 overflow-hidden rounded-3xl border border-line bg-bg-secondary">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
                  <th className="px-6 py-4 font-bold">Product</th>
                  <th className="px-6 py-4 font-bold">Stock</th>
                  <th className="px-6 py-4 font-bold">Low-stock threshold</th>
                  <th className="px-6 py-4 font-bold">Status</th>
                  <th className="px-6 py-4 text-right font-bold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id} className="border-b border-line/50 hover:bg-white/[0.03]">
                    <td className="px-6 py-4 font-bold text-cream">{item.name}</td>
                    <td className="px-6 py-4 text-cream">{item.quantity} pizzas</td>
                    <td className="px-6 py-4 text-muted">{item.threshold} pizzas</td>
                    <td className="px-6 py-4"><StockBadge status={item.status} /></td>
                    <td className="px-6 py-4 text-right">
                      <Button variant="secondary" className="px-3! py-2!" onClick={() => setEditing(item)}>
                        <Pencil size={14} /> Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      <Modal open={!!editing} onClose={() => !saving && setEditing(null)} title={`Inventory — ${editing?.name ?? ''}`}>
        {editing && <InventoryForm key={editing.id} item={editing} saving={saving}
          onCancel={() => setEditing(null)} onSave={save} />}
      </Modal>
    </AdminLayout>
  )
}
