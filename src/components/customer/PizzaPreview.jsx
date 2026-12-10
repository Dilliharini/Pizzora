import { createElement, useEffect, useMemo, useRef } from 'react'
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion'
import { buildLayers } from '../../utils/pizzaLayout'

// Layered, code-drawn pizza (no image assets, so it can never break). Layers are
// stacked crust → sauce → cheese → toppings and each one fades in or out as the
// customer's choices change. Reduced-motion is handled globally by MotionConfig.
export default function PizzaPreview({ base, sauce, cheese, toppings = [] }) {
  const layers = useMemo(
    () => buildLayers({ base, sauce, cheese, toppings }),
    [base, sauce, cheese, toppings]
  )

  // A gentle "bump" whenever the pizza changes.
  const controls = useAnimationControls()
  const signature = layers.map((l) => l.id).join('|')
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    controls.start({ scale: [1, 1.035, 1], transition: { duration: 0.35 } })
  }, [signature, controls])

  const description = base
    ? `Preview of your pizza: ${[base.name, sauce?.name, cheese?.name, ...toppings.map((t) => t.name)].filter(Boolean).join(', ')}`
    : 'Pizza preview. Choose a base to start.'

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[320px]">
      <div
        className="absolute inset-[-8%] rounded-full bg-[radial-gradient(circle,rgba(233,75,50,0.22),transparent_68%)] blur-xl"
        aria-hidden
      />
      <motion.div animate={controls} className="relative h-full w-full">
        <svg viewBox="0 0 200 200" role="img" aria-label={description} className="h-full w-full drop-shadow-[0_18px_30px_rgba(0,0,0,0.5)]">
          {/* empty plate */}
          <circle cx="100" cy="100" r="92" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" strokeDasharray="5 7" />
          <AnimatePresence>
            {layers.map((layer, i) => (
              <motion.g
                key={layer.id}
                initial={{ opacity: 0, y: i > 2 ? -10 : 0 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
              >
                {layer.els.map((el) => createElement(el.tag, { key: el.key, ...el.attrs }))}
              </motion.g>
            ))}
          </AnimatePresence>
        </svg>
        {!base && (
          <p className="pointer-events-none absolute inset-0 grid place-items-center px-10 text-center text-xs font-bold uppercase tracking-[0.2em] text-muted">
            Choose a base to start
          </p>
        )}
      </motion.div>
    </div>
  )
}
