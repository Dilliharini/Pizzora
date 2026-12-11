// Usage:
//   npm run ingredients:init               Dry run (default): reads only, writes nothing.
//   npm run ingredients:init -- --apply    Inserts ONLY the ingredients that are missing.
//
// Safe for production: touches only the `ingredients` collection, never modifies or deletes an
// existing ingredient (stock, thresholds and usage are preserved), matches names
// case-insensitively, and is idempotent. See services/ingredientInitService.js.

const USAGE = `Initialize the ingredient catalog (insert-only).

  npm run ingredients:init               Dry run: show what would be inserted, write nothing
  npm run ingredients:init -- --apply    Insert the missing ingredients (stock 0, threshold 0)

Existing ingredients are never modified. Only the "ingredients" collection is touched.`

// Arguments are checked before anything is imported, so --help and typos never need
// environment variables and never open a database connection.
const args = process.argv.slice(2)
const known = new Set(['--apply', '--help', '-h'])
const unknown = args.filter((arg) => !known.has(arg))
if (unknown.length > 0) {
  console.error(`[ingredients] Unknown option(s): ${unknown.join(' ')}\n\n${USAGE}`)
  process.exit(2)
}
if (args.includes('--help') || args.includes('-h')) {
  console.log(USAGE)
  process.exit(0)
}
const apply = args.includes('--apply')

async function main() {
  const { default: mongoose } = await import('mongoose')
  // This script must never create collections or indexes, not even on a dry run.
  mongoose.set('autoIndex', false)
  mongoose.set('autoCreate', false)

  await import('../config/env.js')
  const { connectDB, disconnectDB } = await import('../config/db.js')
  const { default: Ingredient } = await import('../models/Ingredient.js')
  const { ingredients } = await import('../seeds/seedData.js')
  const { runIngredientInit } = await import('../services/ingredientInitService.js')

  await connectDB()
  try {
    // Host and database name only, never the connection string, so the target can be checked
    // against the Render logs before anything is applied.
    console.log(`[ingredients] Target database: ${mongoose.connection.name} (${mongoose.connection.host})`)
    console.log(`[ingredients] Mode: ${apply ? 'APPLY (inserts missing ingredients)' : 'DRY RUN (read-only)'}`)
    await runIngredientInit({ model: Ingredient, seedIngredients: ingredients, apply })
  } finally {
    await disconnectDB()
  }
}

main().catch((err) => {
  console.error(`[ingredients] Failed: ${err.message}`)
  process.exitCode = 1
})
