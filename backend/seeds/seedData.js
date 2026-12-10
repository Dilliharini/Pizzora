// Seed data copied from the frontend (src/data/products.js) so the API serves the same menu.
// Generated once; edit freely. `npm run seed` only inserts missing records, never overwrites.

export const categories = [
  {
    "name": "Vegetarian",
    "slug": "vegetarian"
  },
  {
    "name": "Non-Veg",
    "slug": "non-veg"
  }
]

export const products = [
  {
    "slug": "margherita-classic",
    "name": "Margherita Classic",
    "description": "San Marzano tomato sauce, fresh mozzarella, basil leaves, cold-pressed olive oil.",
    "price": 349,
    "rating": 4.8,
    "reviews": 412,
    "category": "Vegetarian",
    "veg": true,
    "tags": [
      "Bestseller",
      "Popular"
    ],
    "image": "https://images.unsplash.com/photo-1571997478779-2adcbbe9ab2f?q=80&w=900&auto=format&fit=crop"
  },
  {
    "slug": "farmhouse-supreme",
    "name": "Farmhouse Supreme",
    "description": "Loaded capsicum, roasted onions, juicy tomatoes, mushrooms with a three-cheese blend.",
    "price": 529,
    "rating": 4.7,
    "reviews": 356,
    "category": "Vegetarian",
    "veg": true,
    "tags": [
      "Popular"
    ],
    "image": "https://images.unsplash.com/photo-1513104890138-7c749659a591?q=80&w=900&auto=format&fit=crop"
  },
  {
    "slug": "fiery-peri-peri",
    "name": "Fiery Peri Peri",
    "description": "Peri peri sauce, smoked chicken, red chilli flakes, charred peppers, coriander.",
    "price": 599,
    "rating": 4.9,
    "reviews": 521,
    "category": "Non-Veg",
    "veg": false,
    "tags": [
      "Bestseller"
    ],
    "image": "https://images.unsplash.com/photo-1565895405138-6c3e5f9add8a?q=80&w=900&auto=format&fit=crop"
  },
  {
    "slug": "four-cheese-delight",
    "name": "Four Cheese Delight",
    "description": "Mozzarella, aged cheddar, parmesan and gorgonzola on a slow-fermented crust.",
    "price": 649,
    "rating": 4.8,
    "reviews": 289,
    "category": "Vegetarian",
    "veg": true,
    "tags": [
      "Chef Special"
    ],
    "image": "https://images.unsplash.com/photo-1513456852971-30c0b8199d4d?q=80&w=900&auto=format&fit=crop"
  },
  {
    "slug": "garden-fresh",
    "name": "Garden Fresh",
    "description": "Garden greens, cherry tomatoes, olives, sweet corn on a light garlic-tomato base.",
    "price": 399,
    "rating": 4.5,
    "reviews": 198,
    "category": "Vegetarian",
    "veg": true,
    "tags": [],
    "image": "https://images.unsplash.com/photo-1571407970349-bc81e7e96d47?q=80&w=900&auto=format&fit=crop"
  },
  {
    "slug": "spicy-paneer",
    "name": "Spicy Paneer",
    "description": "Tandoor-spiced paneer cubes, onions, capsicum, mint drizzle on peri-kissed tomato base.",
    "price": 549,
    "rating": 4.7,
    "reviews": 341,
    "category": "Vegetarian",
    "veg": true,
    "tags": [
      "Popular"
    ],
    "image": "https://images.unsplash.com/photo-1588167056543-c8b9b7bbedb0?q=80&w=900&auto=format&fit=crop"
  },
  {
    "slug": "pepperoni-feast",
    "name": "Pepperoni Feast",
    "description": "Double pepperoni, mozzarella, chilli flakes, oregano — crisp edges, molten centre.",
    "price": 679,
    "rating": 4.9,
    "reviews": 604,
    "category": "Non-Veg",
    "veg": false,
    "tags": [
      "Bestseller"
    ],
    "image": "https://images.unsplash.com/photo-1628840042765-ef6e59fda914?q=80&w=900&auto=format&fit=crop"
  },
  {
    "slug": "mediterranean-special",
    "name": "Mediterranean Special",
    "description": "Olives, sun-dried tomatoes, feta crumble, roasted peppers, wild herbs.",
    "price": 629,
    "rating": 4.6,
    "reviews": 176,
    "category": "Non-Veg",
    "veg": false,
    "tags": [],
    "image": "https://images.unsplash.com/photo-1573821663912-6df460f9c684?q=80&w=900&auto=format&fit=crop"
  }
]

export const builderOptions = {
  "bases": [
    {
      "id": "thin-crust",
      "name": "Thin Crust",
      "price": 0
    },
    {
      "id": "hand-tossed",
      "name": "Classic Hand Tossed",
      "price": 40
    },
    {
      "id": "cheese-burst",
      "name": "Cheese Burst",
      "price": 120
    },
    {
      "id": "whole-wheat",
      "name": "Whole Wheat",
      "price": 60
    },
    {
      "id": "pan-crust",
      "name": "Pan Crust",
      "price": 80
    }
  ],
  "sauces": [
    {
      "id": "classic-tomato",
      "name": "Classic Tomato",
      "price": 0
    },
    {
      "id": "peri-peri",
      "name": "Peri Peri",
      "price": 30
    },
    {
      "id": "bbq",
      "name": "BBQ",
      "price": 30
    },
    {
      "id": "pesto",
      "name": "Pesto",
      "price": 50
    },
    {
      "id": "creamy-garlic",
      "name": "Creamy Garlic",
      "price": 40
    }
  ],
  "cheeses": [
    {
      "id": "mozzarella",
      "name": "Mozzarella",
      "price": 0
    },
    {
      "id": "cheddar",
      "name": "Cheddar",
      "price": 40
    },
    {
      "id": "parmesan",
      "name": "Parmesan",
      "price": 50
    },
    {
      "id": "vegan",
      "name": "Vegan Cheese",
      "price": 60
    }
  ],
  "toppings": [
    {
      "id": "capsicum",
      "name": "Capsicum",
      "price": 30
    },
    {
      "id": "onion",
      "name": "Onion",
      "price": 20
    },
    {
      "id": "tomato",
      "name": "Tomato",
      "price": 20
    },
    {
      "id": "olives",
      "name": "Olives",
      "price": 40
    },
    {
      "id": "jalapenos",
      "name": "Jalapenos",
      "price": 40
    },
    {
      "id": "mushroom",
      "name": "Mushroom",
      "price": 40
    },
    {
      "id": "sweet-corn",
      "name": "Sweet Corn",
      "price": 30
    },
    {
      "id": "paneer",
      "name": "Paneer",
      "price": 60
    }
  ]
}

export const ingredients = [
  { name: 'Thin Crust', category: 'Pizza Base', unit: 'pieces' },
  { name: 'Classic Hand Tossed', category: 'Pizza Base', unit: 'pieces' },
  { name: 'Cheese Burst', category: 'Pizza Base', unit: 'pieces' },
  { name: 'Whole Wheat', category: 'Pizza Base', unit: 'pieces' },
  { name: 'Pan Crust', category: 'Pizza Base', unit: 'pieces' },
  { name: 'Classic Tomato', category: 'Sauce', unit: 'millilitres' },
  { name: 'Peri Peri', category: 'Sauce', unit: 'millilitres' },
  { name: 'BBQ', category: 'Sauce', unit: 'millilitres' },
  { name: 'Pesto', category: 'Sauce', unit: 'millilitres' },
  { name: 'White Sauce', category: 'Sauce', unit: 'millilitres' },
  { name: 'Creamy Garlic', category: 'Sauce', unit: 'millilitres' },
  { name: 'Mozzarella', category: 'Cheese', unit: 'grams' },
  { name: 'Cheddar', category: 'Cheese', unit: 'grams' },
  { name: 'Parmesan', category: 'Cheese', unit: 'grams' },
  { name: 'Vegan Cheese', category: 'Cheese', unit: 'grams' },
  { name: 'Onion', category: 'Vegetables', unit: 'grams' },
  { name: 'Capsicum', category: 'Vegetables', unit: 'grams' },
  { name: 'Tomato', category: 'Vegetables', unit: 'grams' },
  { name: 'Mushroom', category: 'Vegetables', unit: 'grams' },
  { name: 'Olives', category: 'Vegetables', unit: 'grams' },
  { name: 'Jalapenos', category: 'Vegetables', unit: 'grams' },
  { name: 'Sweet Corn', category: 'Vegetables', unit: 'grams' },
  { name: 'Paneer', category: 'Cheese', unit: 'grams', usagePerPizza: 25 },
]
