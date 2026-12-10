import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import toast from 'react-hot-toast'
import {
  ArrowRight,
  Droplets,
  ChevronDown,
  Flame,
  Leaf,
  Star,
  Timer,
  Truck,
  Wheat,
} from 'lucide-react'
import Button from '../../components/ui/Button'
import PizzaImage from '../../components/ui/PizzaImage'
import { Reveal, SectionHeading } from '../../components/ui/Reveal'
import { heroImage, builderShowcase, testimonials, howItWorks, productImageFallbacks } from '../../data/products'
import { useProducts } from '../../hooks/useProducts'
import { USE_MOCK_DATA } from '../../services/api'

const whyItems = [
  { icon: Flame, title: 'Stone-Oven Fired', text: 'Baked at 450°C in a stone oven for that charred, blistered crust you cannot fake.' },
  { icon: Leaf, title: 'Farm-Fresh Daily', text: 'Vegetables and herbs delivered every morning. Nothing frozen, nothing stale.' },
  { icon: Timer, title: 'Fast Delivery', text: 'Fired to order and on its way fast. Most orders reach your door in about 35 minutes.' },
  { icon: Truck, title: 'Live Tracking', text: 'Watch your order move from our kitchen to your door, stage by stage.' },
]

export default function Home() {
  const { products, loading, error } = useProducts()
  const featured = products.slice(0, 4)
  const reduce = useReducedMotion()

  return (
    <main>
      {/* ============ HERO ============ */}
      <section className="relative overflow-hidden pt-32 pb-20 sm:pt-40 lg:pt-44 lg:pb-28">
        <div
          className="pointer-events-none absolute -top-40 right-[-10%] size-[600px] rounded-full bg-accent/20 blur-[140px]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute bottom-0 left-[-15%] size-[400px] rounded-full bg-accent-warm/10 blur-[120px]"
          aria-hidden
        />

        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16">
          <div className="relative z-10 text-center lg:text-left">
            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.1 }}
              className="mx-auto max-w-2xl font-display text-4xl font-black leading-[1.08] text-cream sm:text-5xl lg:mx-0"
            >
              Not Just Pizza.
              <span className="block bg-gradient-to-r from-accent via-accent-warm to-accent bg-clip-text text-transparent">
                It's an Experience.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.2 }}
              className="mx-auto mt-6 max-w-lg text-lg leading-relaxed text-muted lg:mx-0"
            >
              Handcrafted flavours. Fresh ingredients. Unforgettable bites. Order a signature
              legend or compose your own masterpiece.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.3 }}
              className="mt-9 flex flex-wrap justify-center gap-4 lg:justify-start"
            >
              <Button to="/menu">
                Explore Menu <ArrowRight size={17} />
              </Button>
              <Button to="/pizza-builder" variant="secondary">
                Build Your Pizza
              </Button>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.5 }}
              className="mt-12 flex flex-wrap items-center justify-center gap-x-8 gap-y-4 lg:justify-start"
            >
              <div>
                <p className="font-display text-2xl font-bold text-cream">50K+</p>
                <p className="text-xs uppercase tracking-widest text-muted">Pizzas served</p>
              </div>
              <div className="h-8 w-px bg-line" />
              <div>
                <p className="flex items-center gap-1.5 font-display text-2xl font-bold text-cream">
                  4.9 <Star size={17} className="fill-accent-warm text-accent-warm" />
                </p>
                <p className="text-xs uppercase tracking-widest text-muted">Average rating</p>
              </div>
              <div className="h-8 w-px bg-line" />
              <div>
                <p className="font-display text-2xl font-bold text-cream">32 min</p>
                <p className="text-xs uppercase tracking-widest text-muted">Avg. delivery</p>
              </div>
            </motion.div>
          </div>

          {/* Hero visual */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.15 }}
            className="relative w-full"
          >
            <div className="relative mx-auto aspect-square w-full max-w-[560px]">
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-accent/30 via-transparent to-accent-warm/20 blur-2xl" aria-hidden />
              <motion.div
                animate={reduce ? {} : { rotate: 360 }}
                transition={{ duration: 60, repeat: Infinity, ease: 'linear' }}
                className="absolute -inset-6 rounded-full border border-dashed border-accent-warm/25"
                aria-hidden
              />
              <div className="relative h-full w-full overflow-hidden rounded-full border-4 border-[#2c2620] shadow-[0_40px_120px_rgba(0,0,0,0.6)]">
                <PizzaImage
                  src={heroImage}
                  alt="Signature Pizzora pizza"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </motion.div>
        </div>

        <motion.div
          animate={reduce ? {} : { y: [0, 8, 0] }}
          transition={{ duration: 1.8, repeat: Infinity }}
          className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 text-muted lg:block"
          aria-hidden
        >
          <ChevronDown size={22} />
        </motion.div>
      </section>

      {/* ============ FEATURED ============ */}
      <section className="py-20 lg:py-28">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <SectionHeading
            eyebrow="Chef's Selection"
            title="Featured Pizzas"
            subtitle="The crowd favourites that keep our ovens glowing — hand-picked by our head chef."
          />
          <div className="mt-12 grid items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {error && <p role="alert" className="text-sm text-accent">{error}</p>}
            {loading && <p className="text-sm text-muted">Loading featured pizzas…</p>}
            {featured.map((p, i) => (
              <Reveal key={p.id} delay={i * 0.08} className="h-full">
                <Link
                  to="/menu"
                  className="group flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-card transition-all duration-300 hover:-translate-y-1.5 hover:border-accent/40 hover:shadow-[0_24px_60px_rgba(0,0,0,0.45)]"
                >
                  <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden">
                    <PizzaImage
                      src={p.image}
                      fallbackSrc={productImageFallbacks[p.id]}
                      alt={p.name}
                      zoom
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                    {p.tags[0] && (
                      <span className="absolute left-3 top-3 rounded-full bg-accent px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-cream">
                        {p.tags[0]}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="min-h-12 font-display text-lg font-semibold leading-snug text-cream">{p.name}</h3>
                      <span className="flex items-center gap-1 text-sm font-bold text-accent-warm">
                        <Star size={13} className="fill-accent-warm" /> {p.rating}
                      </span>
                    </div>
                    <p className="mt-2 line-clamp-2 min-h-12 text-sm leading-relaxed text-muted">
                      {p.description}
                    </p>
                    <div className="mt-auto flex items-center justify-between pt-4">
                      <span className="font-display text-xl font-bold text-cream">₹{p.price}</span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-accent transition-transform group-hover:translate-x-0.5">
                        Order <ArrowRight size={13} />
                      </span>
                    </div>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ============ WHY ============ */}
      <section className="border-y border-line bg-bg-secondary py-20 lg:py-28">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <SectionHeading
            eyebrow="Why Pizzora"
            title="Obsessed With Every Detail"
            subtitle="Four reasons thousands of customers keep coming back for one more slice."
          />
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {whyItems.map(({ icon: Icon, title, text }, i) => (
              <Reveal key={title} delay={i * 0.08}>
                <div className="h-full rounded-3xl border border-line bg-card p-7 transition-all duration-300 hover:-translate-y-1 hover:border-accent/40">
                  <span className="grid size-12 place-items-center rounded-2xl bg-accent/12 text-accent">
                    <Icon size={22} />
                  </span>
                  <h3 className="mt-5 font-display text-lg font-semibold text-cream">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ============ BUILDER PROMO ============ */}
      <section className="py-20 lg:py-28">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal>
            <div className="relative grid items-center gap-8 overflow-hidden rounded-[2.5rem] border border-line bg-gradient-to-br from-[#2a1a14] via-card to-bg-secondary p-6 sm:p-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-10 lg:p-14">
              <div className="relative z-10 max-w-xl py-3 lg:py-8">
                <span className="text-xs font-bold uppercase tracking-[0.3em] text-accent-warm">
                  Your Pizza, Your Rules
                </span>
                <h2 className="mt-4 font-display text-2xl font-bold leading-tight text-cream sm:text-3xl">
                  Build Your Own Masterpiece
                </h2>
                <p className="mt-4 leading-relaxed text-muted">
                  Five bases. Five sauces. Four cheeses. Eight fresh toppings. Millions of
                  combinations — start from just ₹249.
                </p>
                <div className="mt-8">
                  <Button to="/pizza-builder">
                    Start Building <ArrowRight size={17} />
                  </Button>
                </div>
              </div>
              <motion.div
                initial={{ opacity: 0, x: 24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.7, ease: 'easeOut' }}
                className="relative min-h-[240px] overflow-hidden rounded-[1.75rem] sm:min-h-[320px] lg:min-h-[390px]"
              >
                <PizzaImage
                  src={builderShowcase}
                  alt="Freshly customized pizza topped with vegetables, cheese, and herbs"
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#211610]/45 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#211610]/55 lg:via-[#211610]/10 lg:to-transparent"
                  aria-hidden
                />
              </motion.div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ============ HOW IT WORKS ============ */}
      <section className="border-y border-line bg-bg-secondary py-12 lg:py-16">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <SectionHeading
            eyebrow="Made Your Way"
            title="How It Works"
            subtitle="Choose your favourites and make every slice your own."
          />
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {howItWorks.map((s, i) => (
              <Reveal key={s.step} delay={i * 0.1}>
                <div className="flex h-full items-center gap-4 rounded-2xl border border-line bg-card p-5 sm:flex-col sm:items-start sm:gap-3 sm:p-6">
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
                    {i === 0 ? <Wheat size={22} /> : i === 1 ? <Droplets size={22} /> : <Leaf size={22} />}
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-cream">{s.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{s.text}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ============ TESTIMONIALS ============ */}
      <section className="py-20 lg:py-28">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <SectionHeading
            eyebrow="Word of Mouth"
            title="Loved by Pizza People"
            subtitle="Real words from regulars who order weekly."
          />
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {testimonials.map((t, i) => (
              <Reveal key={t.name} delay={i * 0.08}>
                <figure className="flex h-full flex-col rounded-3xl border border-line bg-card p-7">
                  <div className="flex gap-0.5">
                    {Array.from({ length: 5 }).map((_, s) => (
                      <Star
                        key={s}
                        size={14}
                        className={s < t.rating ? 'fill-accent-warm text-accent-warm' : 'text-line'}
                      />
                    ))}
                  </div>
                  <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-cream/85">
                    "{t.text}"
                  </blockquote>
                  <figcaption className="mt-5 border-t border-line pt-4">
                    <p className="text-sm font-bold text-cream">{t.name}</p>
                    <p className="text-xs text-muted">{t.role}</p>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ============ NEWSLETTER ============ */}
      <Newsletter />
    </main>
  )
}

function Newsletter() {
  const [email, setEmail] = useState('')
  const [done, setDone] = useState(false)

  const submit = (e) => {
    e.preventDefault()
    if (!USE_MOCK_DATA) {
      toast.error('Newsletter signup is not connected yet.')
      return
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      toast.error('Please enter a valid email address')
      return
    }
    setDone(true)
    toast.success('You are on the list! (demo)')
  }

  return (
    <section className="pb-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2.5rem] border border-line bg-bg-secondary p-10 text-center sm:p-16">
            <div
              className="pointer-events-none absolute left-1/2 top-0 size-[400px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/15 blur-[100px]"
              aria-hidden
            />
            <div className="relative z-10 mx-auto max-w-xl">
              <h2 className="font-display text-2xl font-bold text-cream">
                Get the Crust Letter
              </h2>
              <p className="mt-3 text-muted">
                New flavour drops, secret menu items and members-only offers. Once a month, no spam.
              </p>
              {!USE_MOCK_DATA ? (
                <p className="mt-8 rounded-2xl border border-line bg-card px-6 py-4 text-sm text-muted">
                  Newsletter signup is not available yet.
                </p>
              ) : done ? (
                <p className="mt-8 rounded-2xl border border-accent/40 bg-accent/10 px-6 py-4 text-sm font-bold text-accent-warm">
                  Welcome aboard — check your inbox for a hello. (Demo: no email is actually sent.)
                </p>
              ) : (
                <form onSubmit={submit} className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="h-13 flex-1 rounded-full border border-line bg-card px-6 text-sm text-cream placeholder:text-muted/60 outline-none transition-colors focus:border-accent"
                  />
                  <Button type="submit" className="h-13">
                    Subscribe
                  </Button>
                </form>
              )}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
