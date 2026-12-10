// Pure geometry + colour data for the builder's layered pizza preview.
// No React in here, so it is easy to reason about and to test.
// The preview is a 200×200 SVG viewBox centred on (100, 100).

export const CENTER = 100

// Deterministic pseudo-random numbers: the same pizza always looks the same,
// and toppings never "jump" when the selection changes.
function seeded(seed) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

const hash = (str) => [...str].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2147483647, 7)

// ---------- colour palettes ----------
export const CRUST = {
  'thin-crust': { fill: '#d9a35f', edge: '#b9803a', width: 5 },
  'hand-tossed': { fill: '#e0ad66', edge: '#bf8742', width: 9 },
  'cheese-burst': { fill: '#e6b86f', edge: '#d59a3d', width: 13, burst: true },
  'whole-wheat': { fill: '#b98650', edge: '#946236', width: 9 },
  'pan-crust': { fill: '#d29a4f', edge: '#a9702b', width: 12 },
}

export const SAUCE = {
  'classic-tomato': '#c8321f',
  'peri-peri': '#e0531b',
  bbq: '#6b2a17',
  pesto: '#5f8a2e',
  'creamy-garlic': '#efe3c8',
}

export const CHEESE = {
  mozzarella: { fill: '#f6ead0', spot: '#fff7e2', opacity: 0.84 },
  cheddar: { fill: '#f0a53a', spot: '#f8c46a', opacity: 0.78 },
  parmesan: { fill: '#f1e3b8', spot: '#fff3cc', opacity: 0.72 },
  vegan: { fill: '#efe0c4', spot: '#faf0da', opacity: 0.82 },
}

// ---------- placement helpers ----------
// Scatter `count` points inside a ring [rMin, rMax] with a minimum spacing.
function scatter(seedKey, count, rMin, rMax, minDist) {
  const rand = seeded(hash(seedKey))
  const pts = []
  let guard = 0
  while (pts.length < count && guard++ < count * 60) {
    const a = rand() * Math.PI * 2
    const r = rMin + Math.sqrt(rand()) * (rMax - rMin)
    const p = { x: CENTER + Math.cos(a) * r, y: CENTER + Math.sin(a) * r, rot: rand() * 360, k: rand() }
    if (pts.every((q) => Math.hypot(q.x - p.x, q.y - p.y) >= minDist)) pts.push(p)
  }
  return pts
}

// ---------- layers ----------
// Each layer returns an array of { key, tag, attrs } elements (SVG primitives).

export function crustLayer(baseId) {
  const c = CRUST[baseId]
  if (!c) return []
  const els = [
    { key: 'crust-shadow', tag: 'circle', attrs: { cx: CENTER, cy: CENTER + 3, r: 94, fill: 'rgba(0,0,0,0.35)' } },
    { key: 'crust-edge', tag: 'circle', attrs: { cx: CENTER, cy: CENTER, r: 94, fill: c.edge } },
    { key: 'crust', tag: 'circle', attrs: { cx: CENTER, cy: CENTER, r: 92, fill: c.fill } },
    { key: 'crust-bake', tag: 'circle', attrs: { cx: CENTER, cy: CENTER, r: 92, fill: 'none', stroke: c.edge, strokeWidth: 1.5, strokeDasharray: '6 9', opacity: 0.45 } },
  ]
  if (c.burst) {
    els.push({ key: 'crust-burst', tag: 'circle', attrs: { cx: CENTER, cy: CENTER, r: 92 - c.width / 2, fill: 'none', stroke: '#f4d58c', strokeWidth: 4, opacity: 0.8 } })
  }
  return els
}

export function sauceLayer(baseId, sauceId) {
  const color = SAUCE[sauceId]
  const c = CRUST[baseId]
  if (!color || !c) return []
  const r = 92 - c.width
  const rand = seeded(hash(`sauce-${sauceId}`))
  const els = [{ key: 'sauce', tag: 'circle', attrs: { cx: CENTER, cy: CENTER, r, fill: color } }]
  // slightly uneven swirls so it reads as sauce, not a flat disc
  for (let i = 0; i < 5; i++) {
    const a = rand() * Math.PI * 2
    const d = rand() * r * 0.6
    els.push({
      key: `sauce-swirl-${i}`,
      tag: 'circle',
      attrs: { cx: CENTER + Math.cos(a) * d, cy: CENTER + Math.sin(a) * d, r: 14 + rand() * 18, fill: 'rgba(255,255,255,0.07)' },
    })
  }
  return els
}

export function cheeseLayer(baseId, cheeseId) {
  const ch = CHEESE[cheeseId]
  const c = CRUST[baseId]
  if (!ch || !c) return []
  const r = 92 - c.width - 3
  const els = [{ key: 'cheese', tag: 'circle', attrs: { cx: CENTER, cy: CENTER, r, fill: ch.fill, opacity: ch.opacity } }]
  scatter(`cheese-${cheeseId}`, 16, 8, r - 6, 16).forEach((p, i) => {
    els.push({
      key: `cheese-pool-${i}`,
      tag: 'ellipse',
      attrs: { cx: p.x, cy: p.y, rx: 7 + p.k * 7, ry: 5 + p.k * 5, fill: ch.spot, opacity: 0.75, transform: `rotate(${p.rot} ${p.x} ${p.y})` },
    })
  })
  return els
}

// Topping drawers: each returns primitives for ONE piece at (x, y).
const PIECE = {
  capsicum: (p, id) => [
    { key: `${id}-a`, tag: 'path', attrs: { d: `M ${p.x - 7} ${p.y} A 7 7 0 0 1 ${p.x + 7} ${p.y}`, fill: 'none', stroke: '#3f9a3a', strokeWidth: 3.2, strokeLinecap: 'round', transform: `rotate(${p.rot} ${p.x} ${p.y})` } },
  ],
  onion: (p, id) => [
    { key: `${id}-a`, tag: 'circle', attrs: { cx: p.x, cy: p.y, r: 6.5, fill: 'none', stroke: '#d9b6e0', strokeWidth: 2, opacity: 0.95 } },
    { key: `${id}-b`, tag: 'circle', attrs: { cx: p.x, cy: p.y, r: 3.2, fill: 'none', stroke: '#e9d3ee', strokeWidth: 1.4, opacity: 0.9 } },
  ],
  tomato: (p, id) => [
    { key: `${id}-a`, tag: 'circle', attrs: { cx: p.x, cy: p.y, r: 8, fill: '#d6301f' } },
    { key: `${id}-b`, tag: 'circle', attrs: { cx: p.x, cy: p.y, r: 5, fill: '#ee5a3f' } },
    { key: `${id}-c`, tag: 'circle', attrs: { cx: p.x, cy: p.y, r: 1.6, fill: '#f8c9a8' } },
  ],
  olives: (p, id) => [
    { key: `${id}-a`, tag: 'circle', attrs: { cx: p.x, cy: p.y, r: 5, fill: '#1f1b1a' } },
    { key: `${id}-b`, tag: 'circle', attrs: { cx: p.x, cy: p.y, r: 1.9, fill: '#c9b28a' } },
  ],
  jalapenos: (p, id) => [
    { key: `${id}-a`, tag: 'circle', attrs: { cx: p.x, cy: p.y, r: 6, fill: '#6ea43a' } },
    { key: `${id}-b`, tag: 'circle', attrs: { cx: p.x, cy: p.y, r: 3.4, fill: '#a9d070' } },
    { key: `${id}-c`, tag: 'circle', attrs: { cx: p.x, cy: p.y, r: 1.1, fill: '#e8f0c4' } },
  ],
  mushroom: (p, id) => [
    { key: `${id}-a`, tag: 'path', attrs: { d: `M ${p.x - 8} ${p.y + 3} A 8 8 0 0 1 ${p.x + 8} ${p.y + 3} Z`, fill: '#d8c3a5', transform: `rotate(${p.rot} ${p.x} ${p.y})` } },
    { key: `${id}-b`, tag: 'rect', attrs: { x: p.x - 2.2, y: p.y + 3, width: 4.4, height: 5.5, rx: 1.4, fill: '#efe3cf', transform: `rotate(${p.rot} ${p.x} ${p.y})` } },
  ],
  'sweet-corn': (p, id) => [
    { key: `${id}-a`, tag: 'circle', attrs: { cx: p.x, cy: p.y, r: 3.1, fill: '#f6c935' } },
    { key: `${id}-b`, tag: 'circle', attrs: { cx: p.x - 0.8, cy: p.y - 0.8, r: 1.1, fill: '#fbe58a' } },
  ],
  paneer: (p, id) => [
    { key: `${id}-a`, tag: 'rect', attrs: { x: p.x - 5, y: p.y - 5, width: 10, height: 10, rx: 2, fill: '#f7efd9', stroke: '#e3d4ad', strokeWidth: 1, transform: `rotate(${p.rot} ${p.x} ${p.y})` } },
  ],
}

// pieces per topping, scaled so every topping reads clearly but doesn't bury the pizza
const COUNT = { capsicum: 9, onion: 9, tomato: 7, olives: 10, jalapenos: 9, mushroom: 8, 'sweet-corn': 24, paneer: 8 }
const SPACING = { capsicum: 17, onion: 16, tomato: 19, olives: 14, jalapenos: 15, mushroom: 18, 'sweet-corn': 9, paneer: 17 }

export function toppingLayer(baseId, toppingId, index = 0) {
  const draw = PIECE[toppingId]
  const c = CRUST[baseId]
  if (!draw || !c) return []
  const rMax = 92 - c.width - 10
  const pts = scatter(`top-${toppingId}-${index}`, COUNT[toppingId] || 8, 8, rMax, SPACING[toppingId] || 16)
  return pts.flatMap((p, i) => draw(p, `${toppingId}-${i}`))
}

// Everything the preview needs, in paint order (bottom → top).
export function buildLayers({ base, sauce, cheese, toppings = [] }) {
  const layers = []
  if (base) layers.push({ id: `crust-${base.id}`, els: crustLayer(base.id) })
  if (base && sauce) layers.push({ id: `sauce-${base.id}-${sauce.id}`, els: sauceLayer(base.id, sauce.id) })
  if (base && cheese) layers.push({ id: `cheese-${base.id}-${cheese.id}`, els: cheeseLayer(base.id, cheese.id) })
  if (base) {
    toppings.forEach((t, i) => layers.push({ id: `top-${base.id}-${t.id}`, els: toppingLayer(base.id, t.id, i) }))
  }
  return layers
}
