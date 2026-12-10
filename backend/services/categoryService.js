import Category from '../models/Category.js'
import escapeRegex from '../utils/escapeRegex.js'
import slugify from '../utils/slugify.js'

// Finds a category by slug or by (case-insensitive) name, e.g. "non-veg" or "Non-Veg".
export async function findCategory(value) {
  if (typeof value !== 'string' || !value.trim()) return null
  const text = value.trim()
  return Category.findOne({
    $or: [{ slug: slugify(text) }, { name: new RegExp(`^${escapeRegex(text)}$`, 'i') }],
  })
}
