function categoryName(product) {
  const category = product.category
  if (typeof category === 'string') return category
  if (category && typeof category === 'object') {
    return category.name || category.slug || category.label || ''
  }
  return ''
}

function isVegetarian(product) {
  if (typeof product.veg === 'boolean') return product.veg
  return categoryName(product).trim().toLowerCase() === 'vegetarian'
}

export function filterProducts(products, { query = '', category = 'All', vegOnly = false, sort = 'popular' } = {}) {
  const normalizedQuery = query.trim().toLowerCase()
  const normalizedCategory = category.trim().toLowerCase()

  const filtered = products.filter((product) => {
    const matchesQuery =
      !normalizedQuery ||
      [product.name, product.description]
        .filter((value) => typeof value === 'string')
        .some((value) => value.toLowerCase().includes(normalizedQuery))
    const matchesCategory =
      normalizedCategory === 'all' ||
      categoryName(product).trim().toLowerCase() === normalizedCategory
    const matchesVegetarian = !vegOnly || isVegetarian(product)

    return matchesQuery && matchesCategory && matchesVegetarian
  })

  const sorters = {
    'price-asc': (a, b) => Number(a.price) - Number(b.price),
    'price-desc': (a, b) => Number(b.price) - Number(a.price),
    rating: (a, b) => Number(b.rating) - Number(a.rating),
    popular: (a, b) => Number(b.reviews) - Number(a.reviews),
  }

  return filtered
    .map((product, index) => ({ product, index }))
    .sort((a, b) => (sorters[sort] || sorters.popular)(a.product, b.product) || a.index - b.index)
    .map(({ product }) => product)
}
