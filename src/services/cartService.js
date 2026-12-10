import { api } from './api'

export function toCartPayload(items) {
  return items.map((item) =>
    item.custom?.ids
      ? { custom: { ids: item.custom.ids }, qty: item.qty }
      : { id: item.id, qty: item.qty }
  )
}

export function fromCartView(view) {
  return (view?.items ?? [])
    .filter((line) => !line.unavailable)
    .map((line, index) => {
      if (line.type === 'custom') {
        const ids = line.custom?.ids
        const key = ids
          ? [ids.base, ids.sauce, ids.cheese, ...(ids.toppings ?? [])].join('-')
          : `line-${index}`
        return {
          id: `custom-${key}-${index}`,
          signature: `custom-${key}`,
          name: line.name,
          description: [line.custom?.base, line.custom?.sauce, line.custom?.cheese, ...(line.custom?.toppings ?? [])]
            .filter(Boolean)
            .join(' · '),
          price: line.price,
          qty: line.qty,
          custom: line.custom,
        }
      }
      return {
        id: line.id,
        name: line.name,
        description: '',
        price: line.price,
        image: line.image,
        qty: line.qty,
      }
    })
}

export const cartService = {
  quote(items) {
    return api.post('/cart/quote', { items: toCartPayload(items) })
  },
  getSavedCart() {
    return api.get('/cart')
  },
  saveCart(items) {
    return api.put('/cart', { items: toCartPayload(items) })
  },
  clearSavedCart() {
    return api.delete('/cart')
  },
}
