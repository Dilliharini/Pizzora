const STYLES = {
  'In Stock': 'bg-emerald-500/15 text-emerald-400',
  'Low Stock': 'bg-accent-warm/15 text-accent-warm',
  'Out of Stock': 'bg-red-500/15 text-red-400',
}
const DOTS = {
  'In Stock': 'bg-emerald-400',
  'Low Stock': 'bg-accent-warm',
  'Out of Stock': 'bg-red-400',
}

export default function StockBadge({ status }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${STYLES[status]}`}>
      <span className={`size-1.5 rounded-full ${DOTS[status]}`} />
      {status}
    </span>
  )
}
