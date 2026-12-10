import test from 'node:test'
import assert from 'node:assert/strict'
import { filterProducts } from '../src/utils/filterProducts.js'

const products = [
  { id: 'margherita-classic', name: 'Margherita Classic', description: 'Tomato, mozzarella, basil.', category: 'Vegetarian', veg: true, price: 349, rating: 4.8, reviews: 412 },
  { id: 'farmhouse-supreme', name: 'Farmhouse Supreme', description: 'Capsicum, onions, tomatoes, mushrooms.', category: 'Vegetarian', veg: true, price: 529, rating: 4.7, reviews: 356 },
  { id: 'fiery-peri-peri', name: 'Fiery Peri Peri', description: 'Peri peri sauce, smoked chicken.', category: 'Non-Veg', veg: false, price: 599, rating: 4.9, reviews: 521 },
  { id: 'four-cheese-delight', name: 'Four Cheese Delight', description: 'Mozzarella, cheddar, parmesan, gorgonzola.', category: 'Vegetarian', veg: true, price: 649, rating: 4.8, reviews: 289 },
  { id: 'garden-fresh', name: 'Garden Fresh', description: 'Greens, cherry tomatoes, olives.', category: 'Vegetarian', veg: true, price: 399, rating: 4.5, reviews: 198 },
  { id: 'spicy-paneer', name: 'Spicy Paneer', description: 'Tandoor-spiced paneer, onions, capsicum.', category: 'Vegetarian', veg: true, price: 549, rating: 4.7, reviews: 341 },
  { id: 'pepperoni-feast', name: 'Pepperoni Feast', description: 'Double pepperoni, mozzarella, chilli flakes.', category: 'Non-Veg', veg: false, price: 679, rating: 4.9, reviews: 604 },
  { id: 'mediterranean-special', name: 'Mediterranean Special', description: 'Olives, sun-dried tomatoes, feta.', category: 'Non-Veg', veg: false, price: 629, rating: 4.6, reviews: 176 },
]

const names = (options) => filterProducts(products, options).map((product) => product.name)

test('search filters by product name and description, ignoring case and whitespace', () => {
  assert.deepEqual(names({ query: '  PEPPERONI ' }), ['Pepperoni Feast'])
  assert.deepEqual(names({ query: 'tandoor-spiced' }), ['Spicy Paneer'])
})

test('Vegetarian and Non-Veg category filters return only matching products', () => {
  assert.equal(names({ category: 'Vegetarian' }).length, 5)
  assert.equal(names({ category: 'Non-Veg' }).length, 3)
})

test('Veg Only combines with search and category filters', () => {
  assert.deepEqual(names({ query: 'paneer', category: 'Vegetarian', vegOnly: true }), ['Spicy Paneer'])
  assert.deepEqual(names({ category: 'Non-Veg', vegOnly: true }), [])
})

test('price sorting orders the filtered results without mutating source products', () => {
  assert.deepEqual(names({ category: 'Non-Veg', sort: 'price-asc' }), [
    'Fiery Peri Peri',
    'Mediterranean Special',
    'Pepperoni Feast',
  ])
  assert.deepEqual(names({ sort: 'price-desc' }).slice(0, 3), [
    'Pepperoni Feast',
    'Four Cheese Delight',
    'Mediterranean Special',
  ])
  assert.equal(products[0].name, 'Margherita Classic')
})

test('changing or clearing filters recomputes all available results', () => {
  assert.equal(names({ query: 'no matching pizza' }).length, 0)
  assert.equal(names({ query: '', category: 'All', vegOnly: false }).length, 8)
})

test('category objects are supported when an API response is populated', () => {
  const populated = [{ ...products[0], category: { name: 'Vegetarian' }, veg: undefined }]
  assert.deepEqual(filterProducts(populated, { category: 'vegetarian' }), populated)
})
