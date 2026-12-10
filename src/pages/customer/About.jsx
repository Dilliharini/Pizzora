import { motion } from 'framer-motion'
import { ArrowRight, Flame, Leaf, Wheat } from 'lucide-react'
import Button from '../../components/ui/Button'
import PizzaImage from '../../components/ui/PizzaImage'
import { Reveal, SectionHeading } from '../../components/ui/Reveal'
import { builderShowcase, heroImage } from '../../data/products'

const values = [
  {
    icon: Wheat,
    title: 'Slow-fermented dough',
    text: 'Our dough rests for 48 hours before it ever meets the oven. That patience is where the flavour and the blistered, airy crust come from.',
  },
  {
    icon: Leaf,
    title: 'Fresh, honest ingredients',
    text: 'Vegetables, herbs and cheeses are sourced for freshness and prepped daily. We keep menus small so every ingredient earns its place.',
  },
  {
    icon: Flame,
    title: 'Fired to order',
    text: 'Nothing is pre-baked or held under a lamp. Each pizza is stretched, topped and fired only after you order it.',
  },
]

const stats = [
  { value: '48 hrs', label: 'Dough fermentation' },
  { value: '450°C', label: 'Stone oven heat' },
  { value: '8', label: 'Signature pizzas' },
  { value: '5×5×4', label: 'Builder combinations' },
]

export default function About() {
  return (
    <main className="pt-28 sm:pt-32">
      {/* Intro */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 sm:px-8 lg:grid-cols-2 lg:pb-28">
        <div>
          <motion.span
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-xs font-bold uppercase tracking-[0.3em] text-accent-warm"
          >
            Our Story
          </motion.span>
          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
            className="mt-4 font-display text-3xl font-black leading-[1.12] text-cream sm:text-4xl"
          >
            Pizza, taken seriously.
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.16 }}
            className="mt-6 max-w-lg text-lg leading-relaxed text-muted"
          >
            Pizzora started with a simple idea: ordering a pizza at home should feel as good as
            sitting at the counter of a great pizzeria. So we obsess over the dough, keep the menu
            focused, and let you compose your own when inspiration strikes.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.24 }}
            className="mt-8 flex flex-wrap gap-4"
          >
            <Button to="/menu">
              Explore Menu <ArrowRight size={16} />
            </Button>
            <Button to="/pizza-builder" variant="secondary">
              Build Your Pizza
            </Button>
          </motion.div>
        </div>

        <Reveal>
          <div className="relative">
            <div
              className="absolute -inset-4 rounded-[2.5rem] bg-gradient-to-br from-accent/25 via-transparent to-accent-warm/15 blur-2xl"
              aria-hidden
            />
            <div className="relative grid grid-cols-5 gap-4">
              <div className="col-span-3 aspect-[4/5] overflow-hidden rounded-3xl border border-line">
                <PizzaImage src={heroImage} alt="Fresh Pizzora pizza" className="h-full w-full object-cover" />
              </div>
              <div className="col-span-2 mt-10 aspect-[3/5] overflow-hidden rounded-3xl border border-line">
                <PizzaImage src={builderShowcase} alt="Pizza toppings" className="h-full w-full object-cover" />
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Values */}
      <section className="border-y border-line bg-bg-secondary py-20 lg:py-28">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <SectionHeading
            eyebrow="What We Believe"
            title="Craft over shortcuts"
            subtitle="Three principles that shape every pizza that leaves our kitchen."
          />
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {values.map(({ icon: Icon, title, text }, i) => (
              <Reveal key={title} delay={i * 0.08}>
                <div className="h-full rounded-3xl border border-line bg-card p-8 transition-all duration-300 hover:-translate-y-1 hover:border-accent/40">
                  <span className="grid size-12 place-items-center rounded-2xl bg-accent/12 text-accent">
                    <Icon size={22} />
                  </span>
                  <h3 className="mt-5 font-display text-xl font-semibold text-cream">{title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted">{text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Stats + CTA */}
      <section className="py-20 lg:py-28">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
            {stats.map((s, i) => (
              <Reveal key={s.label} delay={i * 0.06}>
                <div className="rounded-3xl border border-line bg-bg-secondary p-6 text-center">
                  <p className="font-display text-3xl font-bold text-accent-warm sm:text-4xl">{s.value}</p>
                  <p className="mt-2 text-xs font-bold uppercase tracking-widest text-muted">{s.label}</p>
                </div>
              </Reveal>
            ))}
          </div>
          <p className="mx-auto mt-10 max-w-xl text-center text-xs text-muted/70">
            Pizzora is a demo storefront. Figures and brand details on this page are sample content.
          </p>
        </div>
      </section>
    </main>
  )
}
