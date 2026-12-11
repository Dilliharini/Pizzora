import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import Ingredient from '../models/Ingredient.js'
import { ingredients as seedIngredients } from '../seeds/seedData.js'
import {
  applyIngredientInit,
  buildIngredientDocs,
  hasCaseInsensitiveUniqueNameIndex,
  planIngredientInit,
  runIngredientInit,
} from '../services/ingredientInitService.js'

const GOOD_INDEX = { key: { name: 1 }, unique: true, collation: { locale: 'en', caseLevel: false, strength: 2 } }
const silent = () => {}

// In-memory stand-in for the Ingredient model. It mimics MongoDB semantics that matter here:
// name matching is case-insensitive (collation strength 2), upserts insert only when nothing
// matches, and a matched document may only receive $setOnInsert, which does nothing on a match.
// Any other update operator on an existing document fails the test.
class FakeIngredientModel {
  constructor(docs = [], { indexes = [GOOD_INDEX], failWith = null } = {}) {
    this.docs = docs.map((doc, i) => ({ _id: `existing-${i}`, ...doc }))
    this.indexes = indexes
    this.failWith = failWith
    this.bulkWriteCalls = []
    this.nextId = 1
    this.collection = { indexes: async () => this.indexes.map((index) => ({ ...index })) }
  }

  find() {
    const query = {
      select: () => query,
      lean: async () => this.docs.map((doc) => ({ name: doc.name, category: doc.category })),
    }
    return query
  }

  async bulkWrite(operations, options) {
    this.bulkWriteCalls.push({ operations, options })
    if (this.failWith) throw this.failWith(this, operations)
    let upsertedCount = 0
    for (const { updateOne } of operations) {
      assert.deepEqual(Object.keys(updateOne.update), ['$setOnInsert'], 'update may only use $setOnInsert')
      assert.equal(updateOne.timestamps, false)
      const match = this.docs.find((doc) => doc.name.toLowerCase() === updateOne.filter.name.toLowerCase())
      if (match) continue // matched: $setOnInsert does nothing, document untouched
      this.docs.push({ _id: `new-${this.nextId++}`, ...updateOne.update.$setOnInsert })
      upsertedCount += 1
    }
    return { upsertedCount, matchedCount: operations.length - upsertedCount, modifiedCount: 0 }
  }
}

const existingMozzarella = () => ({
  name: 'Mozzarella',
  category: 'Cheese',
  unit: 'grams',
  currentStock: 500,
  lowStockThreshold: 50,
  usagePerPizza: 70,
  isActive: false,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-06-01T00:00:00Z'),
})

const run = (model, apply, now) =>
  runIngredientInit({ model, seedIngredients, apply, log: silent, ...(now ? { now } : {}) })

test('source of truth: the seed catalog on main has 23 valid, unique ingredients', () => {
  const docs = buildIngredientDocs(seedIngredients)
  assert.equal(docs.length, 23)
  assert.equal(new Set(docs.map((d) => d.name.toLowerCase())).size, 23)
})

test('first run on an empty collection inserts all 23 with stock 0 and threshold 0', async () => {
  const model = new FakeIngredientModel()
  const now = new Date('2026-12-11T10:00:00Z')
  const result = await run(model, true, now)

  assert.equal(result.inserted, 23)
  assert.equal(result.remaining, 0)
  assert.equal(model.docs.length, 23)
  for (const doc of model.docs) {
    assert.equal(doc.currentStock, 0, `${doc.name} stock`)
    assert.equal(doc.lowStockThreshold, 0, `${doc.name} threshold`)
    assert.equal(doc.isActive, true)
    assert.ok(doc.usagePerPizza > 0)
    assert.equal(doc.unit, doc.unit.toLowerCase())
    assert.equal(doc.createdAt.getTime(), now.getTime())
    assert.equal(doc.updatedAt.getTime(), now.getTime())
  }
  assert.equal(model.docs.find((d) => d.name === 'Paneer').usagePerPizza, 25)
  assert.equal(model.docs.find((d) => d.name === 'Thin Crust').usagePerPizza, 1)
  assert.equal(model.bulkWriteCalls[0].options.ordered, false)
})

test('second run is idempotent: no writes, no duplicates, nothing changed', async () => {
  const model = new FakeIngredientModel()
  await run(model, true)
  const snapshot = structuredClone(model.docs)
  model.bulkWriteCalls.length = 0

  const second = await run(model, true)
  assert.equal(second.inserted, 0)
  assert.equal(second.plan.toInsert.length, 0)
  assert.equal(second.plan.alreadyPresent.length, 23)
  assert.equal(model.bulkWriteCalls.length, 0, 'no write is even attempted')
  assert.equal(model.docs.length, 23)
  assert.deepEqual(model.docs, snapshot)
})

test('even a stale plan cannot overwrite: re-applying all 23 docs inserts nothing and changes nothing', async () => {
  const model = new FakeIngredientModel()
  await run(model, true)
  const snapshot = structuredClone(model.docs)

  const result = await applyIngredientInit(model, buildIngredientDocs(seedIngredients))
  assert.equal(result.inserted, 0)
  assert.equal(result.skipped, 23)
  assert.deepEqual(model.docs, snapshot)
})

test('existing ingredient with custom stock, threshold, usage and flags is preserved exactly', async () => {
  const original = existingMozzarella()
  const model = new FakeIngredientModel([original])

  const result = await run(model, true)
  assert.equal(result.inserted, 22)
  assert.equal(model.docs.length, 23)

  const { _id, ...mozzarella } = model.docs.find((d) => d.name === 'Mozzarella')
  assert.equal(_id, 'existing-0')
  assert.deepEqual(mozzarella, original, 'every field, including updatedAt, is unchanged')

  // Also when the write layer is handed the existing name directly.
  await applyIngredientInit(model, buildIngredientDocs(seedIngredients))
  const { _id: _ignored, ...after } = model.docs.find((d) => d.name === 'Mozzarella')
  assert.deepEqual(after, original)
})

test('duplicate names are matched case-insensitively and across categories', async () => {
  const model = new FakeIngredientModel([
    { name: 'THIN CRUST', category: 'Pizza Base', unit: 'pieces', currentStock: 9, lowStockThreshold: 3, usagePerPizza: 1, isActive: true },
    { name: '  paneer ', category: 'Cheese', unit: 'grams', currentStock: 40, lowStockThreshold: 10, usagePerPizza: 25, isActive: true },
    // Same name as seed "Mozzarella" but a different category and different case.
    { name: 'mozzarella', category: 'Sauce', unit: 'millilitres', currentStock: 5, lowStockThreshold: 1, usagePerPizza: 30, isActive: true },
  ])
  const snapshot = structuredClone(model.docs)

  const dry = await run(model, false)
  assert.equal(dry.plan.alreadyPresent.length, 2, 'THIN CRUST and "  paneer " count as present')
  assert.equal(dry.plan.conflicts.length, 1)
  assert.deepEqual(dry.plan.conflicts[0], {
    name: 'Mozzarella',
    seedCategory: 'Cheese',
    existingName: 'mozzarella',
    existingCategory: 'Sauce',
  })
  assert.equal(dry.plan.toInsert.length, 20)

  const applied = await run(model, true)
  assert.equal(applied.inserted, 20)
  assert.equal(model.docs.length, 23, '3 existing + 20 new; no duplicate of any of them')
  assert.deepEqual(model.docs.slice(0, 3), snapshot, 'the three existing records are untouched')
  const names = model.docs.map((d) => d.name.trim().toLowerCase())
  assert.equal(new Set(names).size, names.length, 'no case-insensitive duplicates')
})

test('dry run (the default) never writes', async () => {
  const model = new FakeIngredientModel([existingMozzarella()])
  const snapshot = structuredClone(model.docs)

  const defaultRun = await runIngredientInit({ model, seedIngredients, log: silent })
  assert.equal(defaultRun.mode, 'dry-run')
  assert.equal(defaultRun.remaining, 22)
  assert.equal(model.bulkWriteCalls.length, 0)
  assert.deepEqual(model.docs, snapshot)
})

test('apply refuses to write when the case-insensitive unique name index is missing', async () => {
  for (const indexes of [[], [{ key: { name: 1 }, unique: true }], [{ key: { name: 1 }, collation: GOOD_INDEX.collation }]]) {
    const model = new FakeIngredientModel([], { indexes })
    await assert.rejects(() => run(model, true), /no case-insensitive unique index/)
    assert.equal(model.bulkWriteCalls.length, 0)
    assert.equal(model.docs.length, 0)
  }
  assert.equal(hasCaseInsensitiveUniqueNameIndex([GOOD_INDEX]), true)
  assert.equal(hasCaseInsensitiveUniqueNameIndex([{ key: { name: 1, category: 1 }, unique: true, collation: GOOD_INDEX.collation }]), false)
})

test('a concurrent duplicate-key rejection is tolerated; other errors are not swallowed', async () => {
  const raced = new FakeIngredientModel([], {
    failWith: () =>
      Object.assign(new Error('E11000 duplicate key'), {
        writeErrors: [{ code: 11000 }, { code: 11000 }],
        upsertedCount: 21,
      }),
  })
  const result = await applyIngredientInit(raced, buildIngredientDocs(seedIngredients))
  assert.deepEqual(result, { inserted: 21, skipped: 2, duplicateKeyConflicts: 2 })

  const broken = new FakeIngredientModel([], {
    failWith: () => Object.assign(new Error('network down'), { writeErrors: [{ code: 11000 }, { code: 50 }] }),
  })
  await assert.rejects(() => applyIngredientInit(broken, buildIngredientDocs(seedIngredients)), /network down/)

  const noWriteErrors = new FakeIngredientModel([], { failWith: () => new Error('boom') })
  await assert.rejects(() => applyIngredientInit(noWriteErrors, buildIngredientDocs(seedIngredients)), /boom/)
})

test('invalid or duplicate seed entries are rejected before anything is planned', () => {
  assert.throws(() => buildIngredientDocs([]), /empty or invalid/)
  assert.throws(
    () => buildIngredientDocs([{ name: 'Basil', category: 'Herbs', unit: 'grams' }]),
    /category must be one of/
  )
  assert.throws(
    () =>
      buildIngredientDocs([
        { name: 'Basil', category: 'Vegetables', unit: 'grams' },
        { name: ' BASIL ', category: 'Sauce', unit: 'grams' },
      ]),
    /duplicate name/
  )
  assert.throws(() => buildIngredientDocs([{ name: 'Basil', category: 'Vegetables', unit: '' }]), /unit must be/)
  assert.throws(
    () => buildIngredientDocs([{ name: 'Basil', category: 'Vegetables', unit: 'grams', usagePerPizza: 0 }]),
    /usagePerPizza/
  )
})

test('planning is pure: it does not mutate its inputs', () => {
  const docs = buildIngredientDocs(seedIngredients)
  const existing = [{ name: 'Thin Crust', category: 'Pizza Base' }]
  const docsBefore = structuredClone(docs)
  planIngredientInit(docs, existing)
  assert.deepEqual(docs, docsBefore)
  assert.deepEqual(existing, [{ name: 'Thin Crust', category: 'Pizza Base' }])
})

// Uses the REAL Ingredient model so Mongoose's own casting runs, with only the driver
// collection stubbed (no database connection). This proves what would actually be sent.
test('real Mongoose casting sends $setOnInsert-only upserts (no $set, so existing docs are not touched)', async () => {
  let sent
  const original = Object.getOwnPropertyDescriptor(Ingredient, '$__collection')
  Object.defineProperty(Ingredient, '$__collection', {
    configurable: true,
    value: {
      bulkWrite: async (operations, options) => {
        sent = { operations, options }
        return { upsertedCount: operations.length }
      },
    },
  })
  try {
    const result = await applyIngredientInit(Ingredient, buildIngredientDocs(seedIngredients))
    assert.equal(result.inserted, 23)
  } finally {
    Object.defineProperty(Ingredient, '$__collection', original)
  }

  assert.deepEqual(sent.options, { ordered: false, timestamps: false })
  assert.equal(sent.operations.length, 23)
  for (const { updateOne } of sent.operations) {
    assert.deepEqual(Object.keys(updateOne.update), ['$setOnInsert'], 'no $set / $inc / $unset')
    assert.equal(updateOne.upsert, true)
    assert.deepEqual(Object.keys(updateOne.filter), ['name'])
    assert.equal(updateOne.collation.locale, 'en')
    assert.equal(updateOne.collation.strength, 2)
    const inserted = updateOne.update.$setOnInsert
    assert.equal(inserted.currentStock, 0)
    assert.equal(inserted.lowStockThreshold, 0)
    assert.ok(inserted.createdAt instanceof Date && inserted.updatedAt instanceof Date)
  }
})

test('CLI: --help and unknown options exit before any environment or database access', () => {
  const script = fileURLToPath(new URL('../scripts/init-ingredients.js', import.meta.url))
  // An empty environment guarantees no connection string is available to be used.
  const options = { encoding: 'utf8', env: { PATH: process.env.PATH ?? '' } }

  const help = spawnSync(process.execPath, [script, '--help'], options)
  assert.equal(help.status, 0)
  assert.match(help.stdout, /Dry run/)

  const unknown = spawnSync(process.execPath, [script, '--stock=50'], options)
  assert.equal(unknown.status, 2)
  assert.match(unknown.stderr, /Unknown option/)
})
