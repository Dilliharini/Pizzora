import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { Check, CircleAlert, CircleOff, Leaf, Pencil, Plus, RotateCcw, Search, SlidersHorizontal } from 'lucide-react'
import AdminLayout from '../../components/admin/AdminLayout'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import { ingredientService } from '../../services/ingredientService'

const CATEGORIES = ['Pizza Base', 'Sauce', 'Cheese', 'Vegetables']
const DEFAULT_USAGE = { 'Pizza Base': 1, Sauce: 30, Cheese: 80, Vegetables: 25 }
const DEFAULT_UNIT = { 'Pizza Base': 'pieces', Sauce: 'millilitres', Cheese: 'grams', Vegetables: 'grams' }
const inputClass = 'h-11 w-full rounded-xl border border-line bg-bg-secondary px-4 text-sm text-cream outline-none transition-colors placeholder:text-muted/60 focus:border-accent'
const labelClass = 'mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted'

function statusOf(ingredient) {
  if (!ingredient.isActive) return 'Inactive'
  if (ingredient.currentStock < ingredient.usagePerPizza) return 'Out of Stock'
  if (ingredient.currentStock <= ingredient.lowStockThreshold) return 'Low Stock'
  return 'In Stock'
}

function StatusBadge({ status }) {
  const styles = {
    'In Stock': 'bg-emerald-400/10 text-emerald-400',
    'Low Stock': 'bg-accent-warm/10 text-accent-warm',
    'Out of Stock': 'bg-red-400/10 text-red-400',
    Inactive: 'bg-white/8 text-muted',
  }
  return <span className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${styles[status]}`}>{status}</span>
}

function IngredientForm({ ingredient, saving, onCancel, onSave }) {
  const [form, setForm] = useState(() => ({
    name: ingredient?.name ?? '',
    category: ingredient?.category ?? 'Pizza Base',
    unit: ingredient?.unit ?? DEFAULT_UNIT[ingredient?.category ?? 'Pizza Base'],
    currentStock: String(ingredient?.currentStock ?? 0),
    lowStockThreshold: String(ingredient?.lowStockThreshold ?? 0),
    usagePerPizza: String(ingredient?.usagePerPizza ?? DEFAULT_USAGE[ingredient?.category ?? 'Pizza Base']),
    isActive: ingredient?.isActive ?? true,
  }))
  const [error, setError] = useState('')

  const change = (field) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value
    setForm((current) => ({ ...current, [field]: value }))
  }
  const changeCategory = (event) => {
    const category = event.target.value
    setForm((current) => ({ ...current, category, unit: DEFAULT_UNIT[category], usagePerPizza: String(DEFAULT_USAGE[category]) }))
  }

  const submit = async (event) => {
    event.preventDefault()
    const currentStock = Number(form.currentStock)
    const lowStockThreshold = Number(form.lowStockThreshold)
    const usagePerPizza = Number(form.usagePerPizza)
    if (![currentStock, lowStockThreshold, usagePerPizza].every(Number.isFinite) ||
      currentStock < 0 || lowStockThreshold < 0 || usagePerPizza <= 0) {
      setError('Stock and threshold must be non-negative; usage per pizza must be positive.')
      return
    }
    setError('')
    await onSave({
      name: form.name.trim(),
      category: form.category,
      unit: form.unit.trim(),
      currentStock,
      lowStockThreshold,
      usagePerPizza,
      isActive: form.isActive,
    })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className={labelClass} htmlFor="ingredient-name">Ingredient name</label>
        <input id="ingredient-name" className={inputClass} value={form.name} onChange={change('name')} maxLength="80" required autoFocus />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="ingredient-category">Category</label>
          <select id="ingredient-category" className={inputClass} value={form.category} onChange={changeCategory}>
            {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="ingredient-unit">Stock unit</label>
          <input id="ingredient-unit" className={inputClass} value={form.unit} onChange={change('unit')} maxLength="20" required placeholder="grams, millilitres, pieces" />
        </div>
        <div>
          <label className={labelClass} htmlFor="ingredient-current-stock">Current stock</label>
          <input id="ingredient-current-stock" className={inputClass} type="number" min="0" step="any" value={form.currentStock} onChange={change('currentStock')} required />
        </div>
        <div>
          <label className={labelClass} htmlFor="ingredient-threshold">Low-stock threshold</label>
          <input id="ingredient-threshold" className={inputClass} type="number" min="0" step="any" value={form.lowStockThreshold} onChange={change('lowStockThreshold')} required />
        </div>
        <div className="sm:col-span-2">
          <label className={labelClass} htmlFor="ingredient-usage">Usage per pizza ({form.unit || 'unit'})</label>
          <input id="ingredient-usage" className={inputClass} type="number" min="0.000001" step="any" value={form.usagePerPizza} onChange={change('usagePerPizza')} required />
        </div>
      </div>
      <label className="flex items-center gap-3 rounded-xl border border-line bg-bg-secondary px-4 py-3 text-sm font-medium text-cream">
        <input type="checkbox" checked={form.isActive} onChange={change('isActive')} className="size-4 accent-[#e94b32]" />
        Active in the pizza builder
      </label>
      {error && <p role="alert" className="text-sm text-accent">{error}</p>}
      <div className="flex justify-end gap-3 border-t border-line pt-4">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={saving}>{saving ? 'Saving…' : ingredient ? 'Save Changes' : 'Add Ingredient'}</Button>
      </div>
    </form>
  )
}

function QuantityForm({ title, unit, value, saving, onCancel, onSave }) {
  const [quantity, setQuantity] = useState(String(value))
  const [error, setError] = useState('')
  const submit = async (event) => {
    event.preventDefault()
    const number = Number(quantity)
    if (!Number.isFinite(number) || number < 0) {
      setError('Enter a non-negative number.')
      return
    }
    setError('')
    await onSave(number)
  }
  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <label className={labelClass} htmlFor="ingredient-quantity">{title} ({unit})</label>
        <input id="ingredient-quantity" className={inputClass} type="number" min="0" step="any" value={quantity} onChange={(event) => setQuantity(event.target.value)} required autoFocus />
      </div>
      {error && <p role="alert" className="text-sm text-accent">{error}</p>}
      <div className="flex justify-end gap-3 border-t border-line pt-4">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
      </div>
    </form>
  )
}

export default function AdminIngredients() {
  const [ingredients, setIngredients] = useState([])
  const [lowStock, setLowStock] = useState([])
  const [outOfStock, setOutOfStock] = useState([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [modal, setModal] = useState(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const [all, low, out] = await Promise.all([
        ingredientService.getAll(),
        ingredientService.getLowStock(),
        ingredientService.getOutOfStock(),
      ])
      setIngredients(all)
      setLowStock(low)
      setOutOfStock(out)
    } catch (error) {
      setLoadError(error.message || 'Could not load ingredients.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase()
    return ingredients.filter((ingredient) =>
      !search || `${ingredient.name} ${ingredient.category}`.toLowerCase().includes(search)
    )
  }, [ingredients, query])

  const availableCount = ingredients.filter((item) => item.isActive && item.currentStock >= item.usagePerPizza).length
  const cards = [
    { label: 'Total Ingredients', value: ingredients.length, icon: Leaf, tone: 'text-cream bg-white/8' },
    { label: 'Available', value: availableCount, icon: Check, tone: 'text-emerald-400 bg-emerald-400/12' },
    { label: 'Low Stock', value: lowStock.length, icon: CircleAlert, tone: 'text-accent-warm bg-accent-warm/12' },
    { label: 'Out of Stock', value: outOfStock.length, icon: CircleOff, tone: 'text-red-400 bg-red-400/12' },
  ]

  const runMutation = async (operation, successMessage) => {
    setSaving(true)
    try {
      await operation()
      toast.success(successMessage)
      setModal(null)
      await load()
    } catch (error) {
      toast.error(error.message || 'Ingredient could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  const saveIngredient = (data) => runMutation(async () => {
    if (modal.ingredient) await ingredientService.update(modal.ingredient.id, data)
    else await ingredientService.create(data)
  }, modal.ingredient ? 'Ingredient updated' : 'Ingredient added')

  const saveQuantity = (quantity) => runMutation(async () => {
    if (modal.type === 'stock') await ingredientService.updateStock(modal.ingredient.id, quantity)
    else await ingredientService.updateThreshold(modal.ingredient.id, quantity)
  }, modal.type === 'stock' ? 'Stock updated' : 'Threshold updated')

  const toggleActive = (ingredient) => runMutation(
    () => ingredientService.update(ingredient.id, { isActive: !ingredient.isActive }),
    ingredient.isActive ? 'Ingredient deactivated' : 'Ingredient reactivated'
  )

  return (
    <AdminLayout title="Ingredients" subtitle="Ingredient stock, usage, and reorder thresholds"
      actions={<Button onClick={() => setModal({ type: 'edit', ingredient: null })}><Plus size={16} /> Add Ingredient</Button>}>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, tone }, index) => (
          <motion.section key={label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.05 }}
            className="rounded-2xl border border-line bg-bg-secondary p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted sm:text-xs">{label}</p>
              <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${tone}`}><Icon size={16} /></span>
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-cream sm:text-3xl">{value}</p>
          </motion.section>
        ))}
      </div>

      <section className="mt-6 overflow-hidden rounded-2xl border border-line bg-bg-secondary">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-cream">Ingredient stock</h2>
            <p className="mt-1 text-xs text-muted">Consumption uses each ingredient’s own unit and configured usage per pizza.</p>
          </div>
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1 sm:w-64">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search ingredients" aria-label="Search ingredients" className={`${inputClass} pl-10`} />
            </div>
            <Button variant="secondary" onClick={load} aria-label="Refresh ingredients" title="Refresh"><RotateCcw size={15} /></Button>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-muted" aria-busy="true">Loading ingredients…</div>
        ) : loadError ? (
          <div className="p-6"><EmptyState icon={CircleAlert} title="Ingredients could not be loaded" text={loadError} action={<Button onClick={load}>Try Again</Button>} /></div>
        ) : filtered.length === 0 ? (
          <div className="p-6"><EmptyState icon={Leaf} title="No ingredients found" text="Try a different search or add an ingredient." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead><tr className="border-b border-line text-[11px] uppercase tracking-wider text-muted">
                <th className="px-5 py-3 font-bold">Ingredient</th><th className="px-4 py-3 font-bold">Category</th>
                <th className="px-4 py-3 font-bold">Current stock</th><th className="px-4 py-3 font-bold">Unit</th>
                <th className="px-4 py-3 font-bold">Low threshold</th><th className="px-4 py-3 font-bold">Availability</th>
                <th className="px-5 py-3 text-right font-bold">Actions</th>
              </tr></thead>
              <tbody>
                {filtered.map((ingredient) => (
                  <tr key={ingredient.id} className="border-b border-line/50 last:border-0 hover:bg-white/[0.025]">
                    <td className="px-5 py-4 font-semibold text-cream">{ingredient.name}</td>
                    <td className="px-4 py-4 text-muted">{ingredient.category}</td>
                    <td className="px-4 py-4 tabular-nums text-cream">{ingredient.currentStock} <span className="text-muted">{ingredient.unit}</span></td>
                    <td className="px-4 py-4 text-muted">{ingredient.unit}</td>
                    <td className="px-4 py-4 tabular-nums text-muted">{ingredient.lowStockThreshold} {ingredient.unit}</td>
                    <td className="px-4 py-4"><StatusBadge status={statusOf(ingredient)} /></td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button type="button" onClick={() => setModal({ type: 'edit', ingredient })} title="Edit ingredient" aria-label={`Edit ${ingredient.name}`} className="grid size-9 place-items-center rounded-lg border border-line text-muted transition hover:border-accent/50 hover:text-cream"><Pencil size={15} /></button>
                        <button type="button" onClick={() => setModal({ type: 'stock', ingredient })} title="Update stock" aria-label={`Update stock for ${ingredient.name}`} className="grid size-9 place-items-center rounded-lg border border-line text-muted transition hover:border-accent/50 hover:text-cream"><Plus size={15} /></button>
                        <button type="button" onClick={() => setModal({ type: 'threshold', ingredient })} title="Change threshold" aria-label={`Change threshold for ${ingredient.name}`} className="grid size-9 place-items-center rounded-lg border border-line text-muted transition hover:border-accent/50 hover:text-cream"><SlidersHorizontal size={15} /></button>
                        <button type="button" onClick={() => toggleActive(ingredient)} title={ingredient.isActive ? 'Deactivate ingredient' : 'Reactivate ingredient'} aria-label={`${ingredient.isActive ? 'Deactivate' : 'Reactivate'} ${ingredient.name}`} className={`grid size-9 place-items-center rounded-lg border border-line transition ${ingredient.isActive ? 'text-muted hover:border-red-400/50 hover:text-red-400' : 'text-emerald-400 hover:border-emerald-400/50'}`}>
                          {ingredient.isActive ? <CircleOff size={15} /> : <Check size={15} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal open={!!modal} onClose={() => !saving && setModal(null)} title={modal?.type === 'stock' ? `Update stock · ${modal.ingredient.name}` : modal?.type === 'threshold' ? `Low-stock threshold · ${modal.ingredient.name}` : modal?.ingredient ? `Edit · ${modal.ingredient.name}` : 'Add ingredient'}>
        {modal?.type === 'stock' && <QuantityForm title="Current stock" unit={modal.ingredient.unit} value={modal.ingredient.currentStock} saving={saving} onCancel={() => setModal(null)} onSave={saveQuantity} />}
        {modal?.type === 'threshold' && <QuantityForm title="Low-stock threshold" unit={modal.ingredient.unit} value={modal.ingredient.lowStockThreshold} saving={saving} onCancel={() => setModal(null)} onSave={saveQuantity} />}
        {modal?.type === 'edit' && <IngredientForm key={modal.ingredient?.id ?? 'new'} ingredient={modal.ingredient} saving={saving} onCancel={() => setModal(null)} onSave={saveIngredient} />}
      </Modal>
    </AdminLayout>
  )
}