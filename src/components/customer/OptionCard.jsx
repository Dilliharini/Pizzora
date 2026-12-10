import { motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { formatINR } from '../../utils/format'

// One selectable ingredient in the pizza builder. Out-of-stock options are
// disabled; low-stock ones carry a warning tag.
export default function OptionCard({ selected, onClick, name, price, status = 'In Stock' }) {
  const out = status === 'Out of Stock'
  const low = status === 'Low Stock'
  return (
    <motion.button
      type="button"
      disabled={out}
      aria-pressed={selected}
      whileHover={out ? undefined : { scale: 1.02 }}
      whileTap={out ? undefined : { scale: 0.97 }}
      onClick={onClick}
      className={`relative flex items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-all duration-200 ${
        out
          ? 'cursor-not-allowed border-line bg-card/40 opacity-50'
          : selected
            ? 'border-accent bg-accent/10 shadow-[0_0_0_1px_rgba(233,75,50,0.5),0_10px_30px_rgba(233,75,50,0.15)]'
            : 'border-line bg-card hover:border-accent/40'
      }`}
    >
      <div>
        <p className={`text-sm font-bold ${selected ? 'text-cream' : 'text-cream/90'}`}>{name}</p>
        <p className="mt-0.5 text-xs text-muted">
          {price > 0 ? `+ ${formatINR(price)}` : 'Included'}
          {out && <span className="ml-2 font-bold uppercase tracking-wider text-accent">Out of stock</span>}
          {low && <span className="ml-2 font-bold uppercase tracking-wider text-accent-warm">Low stock</span>}
        </p>
      </div>
      <span
        className={`grid size-6 shrink-0 place-items-center rounded-full border transition-all ${
          selected ? 'border-accent bg-accent text-cream' : 'border-line text-transparent'
        }`}
      >
        <Check size={13} strokeWidth={3} />
      </span>
    </motion.button>
  )
}
