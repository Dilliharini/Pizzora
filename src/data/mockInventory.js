// Sample inventory. Seeds the stock store on first load.
// Later: replaced by GET /api/admin/inventory.
// optionId links an item to an option in the pizza builder.

export const INVENTORY_STORAGE_KEY = 'pizzora_inventory_v1'

export const mockInventory = [
  { id: 'inv-01', name: 'Thin Crust Base', optionId: 'thin-crust', category: 'Pizza Bases', quantity: 64, unit: 'pcs', threshold: 20 },
  { id: 'inv-02', name: 'Hand Tossed Base', optionId: 'hand-tossed', category: 'Pizza Bases', quantity: 48, unit: 'pcs', threshold: 20 },
  { id: 'inv-03', name: 'Cheese Burst Base', optionId: 'cheese-burst', category: 'Pizza Bases', quantity: 12, unit: 'pcs', threshold: 15 },
  { id: 'inv-04', name: 'Whole Wheat Base', optionId: 'whole-wheat', category: 'Pizza Bases', quantity: 30, unit: 'pcs', threshold: 12 },
  { id: 'inv-05', name: 'Pan Crust Base', optionId: 'pan-crust', category: 'Pizza Bases', quantity: 25, unit: 'pcs', threshold: 10 },
  { id: 'inv-06', name: 'Classic Tomato Sauce', optionId: 'classic-tomato', category: 'Sauces', quantity: 8, unit: 'kg', threshold: 6 },
  { id: 'inv-07', name: 'Peri Peri Sauce', optionId: 'peri-peri', category: 'Sauces', quantity: 5, unit: 'kg', threshold: 6 },
  { id: 'inv-08', name: 'BBQ Sauce', optionId: 'bbq', category: 'Sauces', quantity: 14, unit: 'kg', threshold: 6 },
  { id: 'inv-09', name: 'Pesto Sauce', optionId: 'pesto', category: 'Sauces', quantity: 0, unit: 'kg', threshold: 4 },
  { id: 'inv-10', name: 'Creamy Garlic Sauce', optionId: 'creamy-garlic', category: 'Sauces', quantity: 11, unit: 'kg', threshold: 5 },
  { id: 'inv-11', name: 'Mozzarella', optionId: 'mozzarella', category: 'Cheeses', quantity: 22, unit: 'kg', threshold: 8 },
  { id: 'inv-12', name: 'Cheddar', optionId: 'cheddar', category: 'Cheeses', quantity: 9, unit: 'kg', threshold: 6 },
  { id: 'inv-13', name: 'Parmesan', optionId: 'parmesan', category: 'Cheeses', quantity: 4, unit: 'kg', threshold: 5 },
  { id: 'inv-14', name: 'Vegan Cheese', optionId: 'vegan', category: 'Cheeses', quantity: 7, unit: 'kg', threshold: 4 },
  { id: 'inv-15', name: 'Capsicum', optionId: 'capsicum', category: 'Vegetables', quantity: 18, unit: 'kg', threshold: 7 },
  { id: 'inv-16', name: 'Onion', optionId: 'onion', category: 'Vegetables', quantity: 26, unit: 'kg', threshold: 8 },
  { id: 'inv-17', name: 'Olives', optionId: 'olives', category: 'Vegetables', quantity: 6, unit: 'kg', threshold: 5 },
  { id: 'inv-18', name: 'Jalapenos', optionId: 'jalapenos', category: 'Vegetables', quantity: 3, unit: 'kg', threshold: 5 },
  { id: 'inv-19', name: 'Mushroom', optionId: 'mushroom', category: 'Vegetables', quantity: 2, unit: 'kg', threshold: 4 },
  { id: 'inv-20', name: 'Sweet Corn', optionId: 'sweet-corn', category: 'Vegetables', quantity: 13, unit: 'kg', threshold: 5 },
  { id: 'inv-21', name: 'Tomato', optionId: 'tomato', category: 'Vegetables', quantity: 16, unit: 'kg', threshold: 6 },
  { id: 'inv-22', name: 'Paneer', optionId: 'paneer', category: 'Vegetables', quantity: 10, unit: 'kg', threshold: 4 },
]

export const INVENTORY_CATEGORIES = ['Pizza Bases', 'Sauces', 'Cheeses', 'Vegetables']

export const stockStatus = (item) => {
  if (item.quantity <= 0) return 'Out of Stock'
  if (item.quantity <= item.threshold) return 'Low Stock'
  return 'In Stock'
}
