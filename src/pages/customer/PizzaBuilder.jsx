import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { ArrowLeft, ArrowRight, Check, Info, Pizza, ShoppingCart } from 'lucide-react'
import Button from '../../components/ui/Button'
import OptionCard from '../../components/customer/OptionCard'
import PizzaPreview from '../../components/customer/PizzaPreview'
import { pizzaBuilderOptions, CUSTOM_BASE_PRICE, builderShowcase } from '../../data/products'
import { productService } from '../../services/productService'
import { USE_MOCK_DATA } from '../../services/api'
import { useCart } from '../../context/CartContext'
import { formatINR } from '../../utils/format'

const STEPS = [
  { id: 1, key: 'base', label: 'Base', title: 'Choose your base', blurb: 'The foundation of greatness. Required.' },
  { id: 2, key: 'sauce', label: 'Sauce', title: 'Choose your sauce', blurb: 'Required — sets the whole mood.' },
  { id: 3, key: 'cheese', label: 'Cheese', title: 'Choose your cheese', blurb: 'Required — the molten heart of it all.' },
  { id: 4, key: 'toppings', label: 'Vegetables', title: 'Pick your vegetables', blurb: 'Optional — choose as many as you like.' },
]
const OPTION_GROUPS = { base: 'bases', sauce: 'sauces', cheese: 'cheeses', toppings: 'toppings' }
const EMPTY_OPTIONS = { bases: [], sauces: [], cheeses: [], toppings: [] }

export default function PizzaBuilder() {
  const [step, setStep] = useState(1)
  const [base, setBase] = useState(null)
  const [sauce, setSauce] = useState(null)
  const [cheese, setCheese] = useState(null)
  const [toppings, setToppings] = useState([])
  const [options, setOptions] = useState(USE_MOCK_DATA ? pizzaBuilderOptions : EMPTY_OPTIONS)
  const [loadingOptions, setLoadingOptions] = useState(!USE_MOCK_DATA)
  const [optionsError, setOptionsError] = useState(null)
  const { addItem } = useCart()

  useEffect(() => {
    if (USE_MOCK_DATA) return undefined
    let active = true
    productService.getBuilderOptions()
      .then((loaded) => { if (active) setOptions(loaded) })
      .catch((error) => { if (active) setOptionsError(error.message || 'Could not load builder options.') })
      .finally(() => { if (active) setLoadingOptions(false) })
    return () => { active = false }
  }, [])

  const steps = useMemo(() => STEPS.map((entry) => ({
    ...entry,
    options: options[OPTION_GROUPS[entry.key]] || [],
  })), [options])

  const selection = { base, sauce, cheese }
  const current = steps[step - 1]

  const price = useMemo(
    () => productService.calculateCustomPrice({ base, sauce, cheese, toppings }),
    [base, sauce, cheese, toppings]
  )

  // ---- validation: one message per step, or null when the step is fine ----
  const problemFor = (key) => {
    if (key === 'toppings') {
      return toppings.some((item) => item.available === false || item.status === 'Out of Stock')
        ? 'A selected vegetable is no longer available. Remove it to continue.'
        : null
    }
    const label = steps.find((entry) => entry.key === key).label.toLowerCase()
    const picked = selection[key]
    if (!picked) return `Choose a ${label} to continue`
    if (picked.available === false || picked.status === 'Out of Stock') {
      return `The selected ${label} is unavailable. Choose another.`
    }
    return null
  }
  // A step can be opened only when every step before it is valid.
  const reachable = (id) => steps.slice(0, id - 1).every((entry) => !problemFor(entry.key))
  const canAdd = steps.every((entry) => !problemFor(entry.key))
  const hint = problemFor(current.key)

  const choose = (opt) => {
    if (opt.available === false || opt.status === 'Out of Stock') return
    if (current.key === 'base') setBase(opt)
    else if (current.key === 'sauce') setSauce(opt)
    else if (current.key === 'cheese') setCheese(opt)
    else
      setToppings((prev) =>
        prev.find((x) => x.id === opt.id) ? prev.filter((x) => x.id !== opt.id) : [...prev, opt]
      )
  }
  const isSelected = (opt) =>
    current.key === 'toppings' ? toppings.some((t) => t.id === opt.id) : selection[current.key]?.id === opt.id

  const summaryText = () => {
    const parts = [base?.name, sauce?.name, cheese?.name].filter(Boolean)
    if (toppings.length) parts.push(`${toppings.length} vegetable${toppings.length > 1 ? 's' : ''}`)
    return parts.join(' · ')
  }

  const addToCart = () => {
    if (!canAdd) return
    addItem({
      id: `custom-${Date.now()}`,
      signature: `custom-${base.id}-${sauce.id}-${cheese.id}-${toppings.map((t) => t.id).sort().join('+')}`,
      name: `Custom Pizza (${base.name.split(' ')[0]} base)`,
      description: summaryText(),
      price,
      image: builderShowcase,
      custom: {
        base: base.name,
        sauce: sauce.name,
        cheese: cheese.name,
        toppings: toppings.map((t) => t.name),
        // The backend prices these selections; builder ingredients are not stock-tracked.
        ids: { base: base.id, sauce: sauce.id, cheese: cheese.id, toppings: toppings.map((t) => t.id) },
      },
    })
    toast.success('Custom pizza added to cart')
  }

  return (
    <main className="pt-28 sm:pt-32">
      <div className="mx-auto max-w-7xl px-5 pb-24 sm:px-8">
        <div className="max-w-2xl">
          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            className="font-display text-3xl font-bold leading-tight text-cream sm:text-4xl"
          >
            Build Your Pizza
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mt-3 text-muted"
          >
            Four quick steps to a pizza that exists only in your imagination — until now.
          </motion.p>
        </div>

        {/* Progress — later steps unlock as earlier required steps are completed */}
        <nav aria-label="Builder steps" className="mt-10 flex items-center gap-2 sm:gap-4">
          {steps.map((s, i) => {
            const open = reachable(s.id)
            return (
              <div key={s.id} className="flex flex-1 items-center gap-2 sm:gap-4">
                <button
                  type="button"
                  disabled={!open}
                  aria-current={step === s.id ? 'step' : undefined}
                  title={open ? undefined : 'Complete the previous step first'}
                  onClick={() => setStep(s.id)}
                  className="flex items-center gap-2.5 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-full border-2 text-xs font-extrabold transition-all duration-300 ${
                      step > s.id
                        ? 'border-accent bg-accent text-cream'
                        : step === s.id
                          ? 'border-accent text-accent'
                          : 'border-line text-muted'
                    }`}
                  >
                    {step > s.id ? <Check size={14} strokeWidth={3} /> : s.id}
                  </span>
                  <span
                    className={`hidden text-xs font-bold uppercase tracking-wider sm:block ${
                      step >= s.id ? 'text-cream' : 'text-muted'
                    }`}
                  >
                    {s.label}
                  </span>
                </button>
                {i < STEPS.length - 1 && (
                  <div className="h-0.5 flex-1 overflow-hidden rounded bg-line">
                    <motion.div
                      className="h-full bg-accent"
                      initial={false}
                      animate={{ width: step > s.id ? '100%' : '0%' }}
                      transition={{ duration: 0.4 }}
                    />
                  </div>
                )}
              </div>
            )
          })}
        </nav>

        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_380px]">
          {/* Steps panel */}
          <div className="rounded-3xl border border-line bg-bg-secondary p-6 sm:p-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 32 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -32 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
              >
                <h2 className="font-display text-2xl font-semibold text-cream">{current.title}</h2>
                <p className="mt-1 text-sm text-muted">{current.blurb}</p>
                <div
                  role={current.key === 'toppings' ? 'group' : 'radiogroup'}
                  aria-label={current.title}
                  className="mt-6 grid gap-3 sm:grid-cols-2"
                >
                  {current.options.map((o) => (
                    <OptionCard key={o.id} name={o.name} price={o.price} status={o.status || 'In Stock'}
                      selected={isSelected(o)} onClick={() => choose(o)} />
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Validation hint + navigation */}
            <div className="mt-8 border-t border-line pt-6">
              {loadingOptions && <p className="mb-4 text-sm text-muted">Loading builder options…</p>}
              {optionsError && <p role="alert" className="mb-4 text-sm text-accent">{optionsError}</p>}
              <p
                aria-live="polite"
                className={`mb-4 flex min-h-5 items-center gap-2 text-xs font-semibold ${hint ? 'text-accent-warm' : 'text-transparent'}`}
              >
                {hint && <Info size={14} />}
                {(loadingOptions || optionsError) ? '\u00a0' : hint || '\u00a0'}
              </p>
              <div className="flex items-center justify-between">
                <Button variant="ghost" disabled={step === 1} onClick={() => setStep((s) => Math.max(1, s - 1))}>
                  <ArrowLeft size={16} /> Back
                </Button>
                {step < 4 ? (
                  <Button onClick={() => setStep((s) => Math.min(4, s + 1))} disabled={!!hint}>
                    Next <ArrowRight size={16} />
                  </Button>
                ) : (
                  <Button onClick={addToCart} disabled={!canAdd || loadingOptions || !!optionsError}>
                    <ShoppingCart size={16} /> Add to Cart · {formatINR(price)}
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Live preview (shown first on small screens so changes are visible while choosing) */}
          <aside className="order-first h-fit lg:sticky lg:top-28 lg:order-last">
            <div className="overflow-hidden rounded-3xl border border-line bg-bg-secondary">
              <div className="bg-[radial-gradient(circle_at_50%_35%,rgba(244,163,64,0.10),transparent_70%)] px-6 pb-2 pt-6">
                <div className="mx-auto max-w-[220px] sm:max-w-[320px]">
                  <PizzaPreview base={base} sauce={sauce} cheese={cheese} toppings={toppings} />
                </div>
                <div className="mt-4 pb-3 text-center">
                  <p className="font-display text-3xl font-bold text-cream">{formatINR(price)}</p>
                  <p className="text-xs uppercase tracking-widest text-muted">Live price</p>
                </div>
              </div>
              <div className="border-t border-line p-6">
                <div className="flex items-center gap-2 text-accent">
                  <Pizza size={18} />
                  <h3 className="text-sm font-bold uppercase tracking-widest">Your Creation</h3>
                </div>
                <dl className="mt-4 space-y-3 text-sm">
                  {[
                    ['Base', base?.name],
                    ['Sauce', sauce?.name],
                    ['Cheese', cheese?.name],
                    ['Toppings', toppings.length ? toppings.map((t) => t.name).join(', ') : null],
                  ].map(([label, val]) => (
                    <div key={label} className="flex items-start justify-between gap-4">
                      <dt className="shrink-0 text-muted">{label}</dt>
                      <dd className={`text-right font-semibold ${val ? 'text-cream' : 'text-muted/50'}`}>
                        {val || 'Not selected'}
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-5 border-t border-line pt-4 text-xs leading-relaxed text-muted">
                  Base price {formatINR(CUSTOM_BASE_PRICE)} + selected extras. A ₹49 delivery fee
                  (free above ₹899) and 5% tax apply at checkout.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  )
}
