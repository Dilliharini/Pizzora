// Insert-only initialization of the ingredient catalog.
//
// Guarantees (enforced here and covered by tests/ingredientInit.test.js):
//   - Only the `ingredients` collection is ever read or written.
//   - Existing ingredients are NEVER modified: no $set, no updates, no deletes, and Mongoose
//     timestamps are disabled so even `updatedAt` is not touched. Stock, thresholds, usage and
//     the active flag of an existing record stay exactly as they are.
//   - Matching is by name, case-insensitively and across categories, using the same collation
//     as the unique index on Ingredient.name. Running it twice inserts nothing the second time.
//   - New records start with currentStock = 0 and lowStockThreshold = 0.
import { DEFAULT_INGREDIENT_USAGE, INGREDIENT_CATEGORIES } from '../models/Ingredient.js'

// Must match the collation of the unique index declared in models/Ingredient.js.
export const NAME_COLLATION = Object.freeze({ locale: 'en', strength: 2 })

const normalizeName = (name) => String(name ?? '').trim().toLowerCase()

// Validates the seed catalog and turns it into the exact documents that would be inserted.
export function buildIngredientDocs(seedIngredients, now = new Date()) {
  if (!Array.isArray(seedIngredients) || seedIngredients.length === 0) {
    throw new Error('The seed ingredient catalog is empty or invalid.')
  }

  const problems = []
  const seenNames = new Map()
  const docs = []

  seedIngredients.forEach((item, index) => {
    const label = `seed ingredient #${index + 1}${item?.name ? ` (${item.name})` : ''}`
    const name = typeof item?.name === 'string' ? item.name.trim() : ''
    const unit = typeof item?.unit === 'string' ? item.unit.trim().toLowerCase() : ''
    const usagePerPizza = item?.usagePerPizza ?? DEFAULT_INGREDIENT_USAGE[item?.category]

    if (!name || name.length > 80) problems.push(`${label}: name must be 1-80 characters`)
    if (!INGREDIENT_CATEGORIES.includes(item?.category)) {
      problems.push(`${label}: category must be one of ${INGREDIENT_CATEGORIES.join(', ')}`)
    }
    if (!unit || unit.length > 20) problems.push(`${label}: unit must be 1-20 characters`)
    if (!Number.isFinite(usagePerPizza) || usagePerPizza <= 0) {
      problems.push(`${label}: usagePerPizza must be a positive number`)
    }

    const key = normalizeName(name)
    if (key) {
      if (seenNames.has(key)) problems.push(`${label}: duplicate name (case-insensitive) of "${seenNames.get(key)}"`)
      else seenNames.set(key, name)
    }

    docs.push({
      name,
      category: item?.category,
      unit,
      currentStock: 0,
      lowStockThreshold: 0,
      usagePerPizza,
      isActive: true,
      createdAt: new Date(now),
      updatedAt: new Date(now),
    })
  })

  if (problems.length > 0) throw new Error(`Invalid seed ingredient catalog:\n - ${problems.join('\n - ')}`)
  return docs
}

// Pure classification of what a run would do. `existing` is [{ name, category }] from the DB.
export function planIngredientInit(docs, existing) {
  const existingByName = new Map(existing.map((item) => [normalizeName(item.name), item]))
  const toInsert = []
  const alreadyPresent = []
  const conflicts = []

  for (const doc of docs) {
    const found = existingByName.get(normalizeName(doc.name))
    if (!found) toInsert.push(doc)
    else if (found.category === doc.category) alreadyPresent.push({ name: doc.name, category: doc.category })
    else {
      // Same name (ignoring case) already used under another category. Left untouched and
      // NOT inserted, because the unique name index would reject it anyway.
      conflicts.push({
        name: doc.name,
        seedCategory: doc.category,
        existingName: found.name,
        existingCategory: found.category,
      })
    }
  }
  return { toInsert, alreadyPresent, conflicts }
}

// True when the case-insensitive unique index on `name` exists (the safety net against
// duplicates if two runs ever overlap).
export function hasCaseInsensitiveUniqueNameIndex(indexes = []) {
  return indexes.some(
    (index) =>
      index?.unique === true &&
      Object.keys(index.key ?? {}).length === 1 &&
      index.key.name === 1 &&
      index.collation?.locale === NAME_COLLATION.locale &&
      index.collation?.strength === NAME_COLLATION.strength
  )
}

async function assertUniqueNameIndex(model) {
  let indexes = []
  try {
    indexes = await model.collection.indexes()
  } catch (err) {
    // A collection that does not exist yet has no indexes.
    if (err?.code !== 26 && err?.codeName !== 'NamespaceNotFound') throw err
  }
  if (!hasCaseInsensitiveUniqueNameIndex(indexes)) {
    throw new Error(
      'The ingredients collection has no case-insensitive unique index on "name", so overlapping ' +
        'runs could create duplicates. Start the API once (Mongoose builds the index) and re-run. Nothing was written.'
    )
  }
}

// The only write path. Upserts keyed on name with $setOnInsert ONLY, so a document that already
// exists is matched and left byte-for-byte unchanged. `timestamps: false` is essential: with
// Mongoose's default it would add `$set: { updatedAt }` and modify existing records.
export async function applyIngredientInit(model, docs) {
  if (docs.length === 0) return { inserted: 0, skipped: 0, duplicateKeyConflicts: 0 }

  const operations = docs.map((doc) => ({
    updateOne: {
      filter: { name: doc.name },
      collation: { ...NAME_COLLATION },
      update: { $setOnInsert: { ...doc } },
      upsert: true,
      timestamps: false,
      setDefaultsOnInsert: false,
    },
  }))

  let inserted = 0
  let duplicateKeyConflicts = 0
  try {
    const result = await model.bulkWrite(operations, { ordered: false, timestamps: false })
    inserted = result?.upsertedCount ?? 0
  } catch (err) {
    // Another process inserted the same name between our read and write: the unique index
    // rejected the duplicate. That is the desired outcome, not a failure.
    const writeErrors = err?.writeErrors ?? []
    const onlyDuplicateKey =
      writeErrors.length > 0 && writeErrors.every((writeError) => (writeError.code ?? writeError.err?.code) === 11000)
    if (!onlyDuplicateKey) throw err
    inserted = err.upsertedCount ?? err.result?.upsertedCount ?? 0
    duplicateKeyConflicts = writeErrors.length
  }
  return { inserted, skipped: docs.length - inserted, duplicateKeyConflicts }
}

// Orchestrates one run. Dry run by default: nothing is written unless apply === true.
export async function runIngredientInit({
  model,
  seedIngredients,
  apply = false,
  log = console.log,
  now = new Date(),
}) {
  const docs = buildIngredientDocs(seedIngredients, now)
  const readExisting = () => model.find().select('name category').lean()

  const plan = planIngredientInit(docs, await readExisting())
  log(`[ingredients] Seed catalog: ${docs.length} ingredients`)
  log(`[ingredients] Already present (left untouched): ${plan.alreadyPresent.length}`)
  log(`[ingredients] Missing (would be inserted): ${plan.toInsert.length}`)
  for (const doc of plan.toInsert) log(`[ingredients]   + ${doc.name} (${doc.category}, ${doc.unit})`)
  if (plan.conflicts.length > 0) {
    log(`[ingredients] Name conflicts (existing record kept, seed entry skipped): ${plan.conflicts.length}`)
    for (const c of plan.conflicts) {
      log(`[ingredients]   ! "${c.name}" (${c.seedCategory}) conflicts with existing "${c.existingName}" (${c.existingCategory})`)
    }
  }

  if (!apply) {
    log('[ingredients] DRY RUN: no changes were made.')
    if (plan.toInsert.length > 0) log('[ingredients] Re-run with --apply to insert the missing ingredients.')
    return { mode: 'dry-run', plan, inserted: 0, skipped: 0, remaining: plan.toInsert.length }
  }

  if (plan.toInsert.length === 0) {
    log('[ingredients] Nothing to insert. No changes were made.')
    return { mode: 'apply', plan, inserted: 0, skipped: 0, remaining: 0 }
  }

  await assertUniqueNameIndex(model)
  const result = await applyIngredientInit(model, plan.toInsert)

  const after = planIngredientInit(docs, await readExisting())
  log(`[ingredients] Inserted: ${result.inserted}, skipped (already existed by write time): ${result.skipped}`)
  log(`[ingredients] Verification: ${after.toInsert.length} seed ingredient(s) still missing.`)
  return { mode: 'apply', plan, ...result, remaining: after.toInsert.length }
}
