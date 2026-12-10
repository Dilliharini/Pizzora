import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import Button from '../../components/ui/Button'

export default function NotFound() {
  const { pathname } = useLocation()
  return (
    <main className="relative flex min-h-[80vh] items-center justify-center overflow-hidden px-5 pb-24 pt-32 text-center">
      <div
        className="pointer-events-none absolute left-1/2 top-1/3 size-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/15 blur-[130px]"
        aria-hidden
      />
      <motion.div
        initial={{ opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 max-w-lg"
      >
        <p className="font-display text-8xl font-black text-accent/30 sm:text-9xl">404</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-cream sm:text-4xl">
          This slice is missing
        </h1>
        <p className="mt-4 leading-relaxed text-muted">
          We couldn't find <span className="break-all font-semibold text-cream/85">{pathname}</span>.
          It may have been moved, or the link might be mistyped.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button to="/">
            Back to Home <ArrowRight size={16} />
          </Button>
          <Button to="/menu" variant="secondary">
            Explore Menu
          </Button>
        </div>
      </motion.div>
    </main>
  )
}
