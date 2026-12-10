// Usage: npm run seed
// Inserts the starter menu and ingredient catalog into MongoDB.
// Safe to re-run: existing records are left untouched (nothing is overwritten or deleted).
import '../config/env.js'
import mongoose from 'mongoose'
import { connectDB, disconnectDB } from '../config/db.js'
import Category from '../models/Category.js'
import Product from '../models/Product.js'
import BuilderOption from '../models/BuilderOption.js'
import Ingredient, { DEFAULT_INGREDIENT_USAGE } from '../models/Ingredient.js'
import { builderOptions, categories, ingredients, products } from './seedData.js'

const TYPE_BY_GROUP = { bases: 'base', sauces: 'sauce', cheeses: 'cheese', toppings: 'topping' }

async function seed() {
  await connectDB()

  const catOps = categories.map((c, i) => ({
    updateOne: { filter: { slug: c.slug }, update: { $setOnInsert: { ...c, sortOrder: i } }, upsert: true },
  }))
  const catResult = await Category.bulkWrite(catOps)

  const catIds = Object.fromEntries((await Category.find()).map((c) => [c.name, c._id]))
  const prodOps = products.map((p, i) => {
    const { slug, category, ...rest } = p
    return {
      updateOne: {
        filter: { slug },
        update: { $setOnInsert: { slug, ...rest, category: catIds[category], sortOrder: i } },
        upsert: true,
      },
    }
  })
  const prodResult = await Product.bulkWrite(prodOps)

  const ingredientOps = ingredients.map((ingredient) => ({
    updateOne: {
      filter: { category: ingredient.category, name: ingredient.name },
      update: {
        $setOnInsert: {
          ...ingredient,
          currentStock: 0,
          lowStockThreshold: 0,
          usagePerPizza: ingredient.usagePerPizza ?? DEFAULT_INGREDIENT_USAGE[ingredient.category],
        },
      },
      upsert: true,
    },
  }))
  const ingredientResult = await Ingredient.bulkWrite(ingredientOps)
  const usageByName = new Map(ingredients.map((ingredient) => [
    ingredient.name.toLowerCase(),
    ingredient.usagePerPizza ?? DEFAULT_INGREDIENT_USAGE[ingredient.category],
  ]))
  const missingUsage = await Ingredient.find({ usagePerPizza: { $exists: false } }).select('_id name category').lean()
  if (missingUsage.length) {
    await Ingredient.bulkWrite(missingUsage.map((ingredient) => ({
      updateOne: {
        filter: { _id: ingredient._id, usagePerPizza: { $exists: false } },
        update: { $set: { usagePerPizza: usageByName.get(ingredient.name.toLowerCase()) ?? DEFAULT_INGREDIENT_USAGE[ingredient.category] } },
      },
    })))
  }
  const ingredientByName = new Map((await Ingredient.find().select('_id name').lean()).map((item) => [item.name.toLowerCase(), item]))

  const optionOps = Object.entries(builderOptions).flatMap(([group, items]) =>
    items.map((o, i) => {
      const ingredient = ingredientByName.get(o.name.toLowerCase())
      return {
        updateOne: {
          filter: { type: TYPE_BY_GROUP[group], optionId: o.id },
          update: {
            ...(ingredient ? { $set: { ingredient: ingredient._id } } : {}),
            $setOnInsert: { type: TYPE_BY_GROUP[group], optionId: o.id, name: o.name, price: o.price, sortOrder: i },
          },
          upsert: true,
        },
      }
    })
  )
  const optResult = await BuilderOption.bulkWrite(optionOps)

  console.log(`[seed] categories: ${catResult.upsertedCount} added, ${categories.length - catResult.upsertedCount} already present`)
  console.log(`[seed] products: ${prodResult.upsertedCount} added, ${products.length - prodResult.upsertedCount} already present`)
  console.log(`[seed] builder options: ${optResult.upsertedCount} added, ${optionOps.length - optResult.upsertedCount} already present`)
  console.log(`[seed] ingredients: ${ingredientResult.upsertedCount} added, ${ingredients.length - ingredientResult.upsertedCount} already present`)
}

seed()
  .catch((err) => {
    console.error(`[seed] Failed: ${err.message}`)
    process.exitCode = 1
  })
  .finally(async () => {
    if (mongoose.connection.readyState) await disconnectDB()
  })
