# PIZZORA Backend

Express + MongoDB Atlas (Mongoose) REST API for PIZZORA.

| Phase | Status | Scope |
| --- | --- | --- |
| 1 | done | Server foundation, MongoDB connection, `GET /api/health` |
| 2 | done | Authentication (register, login, admin login, logout, session) and users |
| 3 | done | Categories, products (menu), custom-pizza builder options, seed data |
| 4 | done | Cart (server-priced quotes + saved cart), orders (guest + logged in), admin order management, dashboard |

Still empty (return a JSON 404): `/api/inventory`, `/api/payments`. Stock is **not** deducted when an order is placed yet; that arrives with the inventory phase.

## Requirements

- Node.js 20.19 or newer (`node -v`)
- MongoDB Atlas cluster with a **database user** and your IP under **Network Access**

## Setup

```bash
cd backend
npm install
```

Edit `backend/.env` (copy `.env.example` if you do not have one). Needed values:

```
MONGODB_URI=mongodb+srv://USERNAME:PASSWORD@pizzora-cluster.lhjeabh.mongodb.net/pizzora?retryWrites=true&w=majority
JWT_SECRET=<paste the output of: npm run generate-secret>
```

- `MONGODB_URI`: your Atlas **database user** credentials; URL-encode special characters in the password.
- `JWT_SECRET`: 32+ random characters. Run `npm run generate-secret`, copy the output into `.env`. Never share it.
- `.env` is git-ignored. Never commit it.

Then load the starter menu and create your admin account:

```bash
npm run seed            # categories, pizzas, builder options, and ingredient catalog (safe to re-run; never overwrites)
```

Add these three lines to `.env`, run the command, then **delete the ADMIN_PASSWORD line**:

```
ADMIN_NAME=Your Name
ADMIN_EMAIL=you@example.com
ADMIN_PASSWORD=a-strong-password-8-or-more-characters
```
```bash
npm run seed:admin
```

Public sign-up can only ever create `customer` accounts; admins are created only this way.

### Initialize ingredients only (safe for an existing/production database)

`npm run seed` also writes categories, products and builder options. To add **only** the ingredient
catalog to a database that is already in use, run the dedicated script instead. It touches only the
`ingredients` collection, never modifies or deletes an existing ingredient (stock, thresholds and usage
are preserved), matches names case-insensitively, and is safe to run repeatedly.

```bash
npm run ingredients:init              # dry run (default): prints the target database and what would be inserted
npm run ingredients:init -- --apply   # inserts only the missing ingredients (stock 0, low-stock threshold 0)
```

Check that the printed database name matches the one in the Render logs (`[db] MongoDB connected: host/name`)
before applying. New ingredients start at stock 0, so set their stock in Admin → Ingredients afterwards.
Run it from a machine whose `backend/.env` points at the intended database, and never share that file.

## Run

```bash
npm run dev     # development (nodemon)
npm start       # plain node
```

## Verify everything automatically

With the server running (second terminal):

```bash
npm run smoke           # phases 2-3: auth, users, menu
npm run smoke:orders    # phase 4: cart, orders, admin orders, dashboard
```

`smoke` checks ~54 behaviours (auth, roles, validation, menu, admin writes, security) and deletes the
temporary `smoke-` records it creates. Expect `54 passed, 0 failed`. `smoke:orders` checks ~74 behaviours (expect `74 passed, 0 failed`; it needs `npm run seed` first). Both clean up after themselves. It makes ~6 deliberately failing
logins; the brute-force limiter allows 10 failures per 15 minutes per IP, so if you re-run it many
times in a row, restart the server to reset the counter.

## Endpoints

Cookie sessions: login/register set an HttpOnly cookie `pizzora_token` (7 days by default). Postman
keeps cookies automatically; you can also send `Authorization: Bearer <token>`.

### Auth: `/api/auth`
| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| POST | `/register` | public | `{ name, email, password }` (password min 6). Returns `{ user }` + cookie |
| POST | `/login` | public | `{ email, password }` |
| POST | `/admin/login` | public | Same, but only admin accounts succeed |
| POST | `/logout` | public | Clears the cookie |
| GET | `/me` | logged in | Current user |
| POST | `/forgot-password` | public | Returns 501: needs an email provider (later phase) |

### Users: `/api/users`
| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| GET / PATCH | `/me` | logged in | PATCH `{ name?, phone? }` |
| PATCH | `/me/password` | logged in | `{ currentPassword, newPassword }` |
| GET | `/` | admin | `?page=&limit=&search=&role=` |
| GET | `/:id` | admin | |
| PATCH | `/:id/status` | admin | `{ isActive }` (takes effect immediately) |

### Menu
| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| GET | `/api/products` | public | Plain array. `?category=&veg=true&search=&sort=price_asc\|price_desc\|rating\|popular` |
| GET | `/api/products/builder-options` | public | `{ bases, sauces, cheeses, toppings, customBasePrice }` |
| GET | `/api/products/:id` | public | `id` is the slug, e.g. `margherita-classic` |
| POST / PATCH / DELETE | `/api/products[/:id]` | admin | Admins can add `?includeUnavailable=true` to list hidden items |
| GET | `/api/categories[/:id]` | public | |
| POST / PATCH / DELETE | `/api/categories[/:id]` | admin | Delete refused while products use it |

### Cart: `/api/cart`
The frontend keeps the cart in browser storage; these endpoints add server-calculated prices and an optional saved cart.
| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| POST | `/quote` | public | `{ items }` returns priced lines and totals. Nothing is saved |
| GET | `/` | logged in | Saved cart, freshly priced. Items removed from the menu come back flagged `unavailable` |
| PUT | `/` | logged in | `{ items }` replaces the saved cart (unknown items are rejected) |
| DELETE | `/` | logged in | Clears it |

Item formats (extra fields such as `price` or `name` are ignored):
`{ "id": "margherita-classic", "qty": 2 }` or
`{ "qty": 1, "custom": { "ids": { "base": "hand-tossed", "sauce": "pesto", "cheese": "parmesan", "toppings": ["olives", "paneer"] } } }`
(quantity is a whole number 1 to 20; at most 30 lines).

### Orders: `/api/orders`
| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| POST | `/` | public (guests allowed) | `{ customer, phone, address, paymentMethod: "cod" \| "razorpay", items }`. Linked to the account when logged in |
| GET | `/my-orders` | logged in | Array, newest first |
| GET | `/:id` | public | Owner/admin get the full order. Everyone else gets a reduced tracking view (no name or phone, masked address) because ids like `PZR-1001` are guessable |

Totals are always calculated on the server: subtotal from database prices, 5% tax, and a 49 delivery fee unless the subtotal is above 899.
Client-sent `amount`, prices, `paymentStatus` and `status` are ignored. Online (Razorpay) orders stay `Pending` until the payments phase verifies them.

### Admin: `/api/admin` (admin only)
| Method | Path | Notes |
| --- | --- | --- |
| GET | `/orders` | Array. `?status=&paymentStatus=&search=&limit=` |
| PATCH | `/orders/:id/status` | `{ status }`: Order Received, In Kitchen, Sent to Delivery, Delivered. Forward only (may skip). COD becomes Paid on delivery |
| PATCH | `/orders/:id/cancel` | Cancels an order only while its status is `Order Received`; restores catalog-product stock once |
| PATCH | `/orders/:id/payment` | `{ paymentStatus }`: Pending to Paid/Failed, Failed to Paid, Paid to Refunded |
| GET | `/dashboard` | `{ totals, weeklyTrend, revenueByDay, popularPizzas }` from real orders; revenue counts only Paid orders |

### Ingredient Inventory: `/api/admin/ingredients` (admin only)
| Method | Path | Notes |
| --- | --- | --- |
| GET | `/` and `/:id` | Lists all ingredients, including inactive records, or returns one ingredient |
| GET | `/low-stock` | Active ingredients with `currentStock <= lowStockThreshold` |
| GET | `/out-of-stock` | Active ingredients with less stock than one configured pizza portion |
| POST | `/` | `{ name, category, unit, currentStock?, lowStockThreshold?, usagePerPizza?, isActive? }`; names are case-insensitively unique |
| PATCH | `/:id` | Updates any supported ingredient field |
| PATCH | `/:id/stock` | `{ currentStock }`; non-negative number, fractions allowed |
| PATCH | `/:id/threshold` | `{ lowStockThreshold }`; non-negative number, fractions allowed |
| DELETE | `/:id` | Soft-deactivates ingredients referenced by custom order history; otherwise permanently deletes |

Categories are `Pizza Base`, `Sauce`, `Cheese`, and `Vegetables`. Each ingredient has its own unit, such as `pieces`, `grams`, or `millilitres`. `usagePerPizza` is measured in that unit and is configurable per ingredient.

### Inventory: `/api/admin` (admin only)

Run `npm run inventory:init` once after deploying this phase. It initializes missing product stock to `0` and missing low-stock thresholds to `5`; existing values and other product fields are preserved.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/inventory` | All products with stock quantity, threshold, and availability |
| GET | `/inventory/low-stock` | Products at or below their configured threshold |
| GET | `/inventory/out-of-stock` | Products with zero stock |
| PATCH | `/inventory/:productSlug` | `{ stockQuantity?, lowStockThreshold? }`; values must be non-negative integers |

Catalog-product and custom-pizza ingredient stock are deducted atomically when an order is placed. Insufficient stock rejects the entire order. Admins may cancel an order only while it is `Order Received`; cancellation restores both stock types exactly once using the order's stored ingredient deduction snapshot. Razorpay deductions happen only after successful payment verification; COD deductions happen when the order is placed. Failed payments do not create orders or consume stock.

Response shapes for products, builder options and `{ user }` match what the existing frontend services
already expect, so Phase 4+ can switch the frontend from mock data without reshaping responses.
Errors are always `{ "success": false, "message": "...", "details"?: [...] }`.

## Quick manual test (curl)

```bash
curl http://localhost:5000/api/health
curl http://localhost:5000/api/products
curl -c jar.txt -H "Content-Type: application/json" -d '{"name":"Test User","email":"test@example.com","password":"secret12"}' http://localhost:5000/api/auth/register
curl -b jar.txt http://localhost:5000/api/auth/me
```
(On Windows use Postman, or `curl.exe` with the JSON body in a file: `-d @body.json`.)

## Security notes

- Passwords: bcrypt (12 rounds); only the hash is stored and it is never returned.
- Sessions: JWT (HS256) in an HttpOnly, SameSite cookie (`Secure` in production). The user is re-checked
  in the database on every request, so deactivation and role changes apply immediately.
- Roles are never read from request bodies. Inputs are type-checked (blocks NoSQL operator injection).
- Login/register are rate limited per IP. Behind a proxy set `TRUST_PROXY=true`.
- Minimum password length is 6 to match the current frontend form. Consider raising both to 8 later.
- If the frontend is deployed on a different domain than the API, set `COOKIE_SAME_SITE=none` and use HTTPS.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `Missing ... JWT_SECRET` / `too short or still a placeholder` | Run `npm run generate-secret` and put the output in `.env` |
| `still contains placeholder text` | Edit `MONGODB_URI` in `.env` |
| `Authentication failed` | Wrong database user/password, or unencoded special characters |
| `Cannot reach Atlas` | No internet, or your IP is not in Atlas > Network Access |
| `Port 5000 is already in use` | macOS AirPlay uses 5000: set `PORT=5001` and update the frontend `VITE_API_BASE_URL` |
| `Too many attempts` (429) | Wait 15 minutes or restart the server |
| Menu empty | Run `npm run seed` |
| `Too many orders` (429) | Order limiter: 30 successful orders per hour per IP (`ORDER_RATE_LIMIT_MAX`). Restart the server to reset |
| Browser CORS error | `CLIENT_URL` must exactly match the frontend origin |

## Structure

```
backend/
  config/       env.js, db.js, pricing.js
  controllers/  health, auth, user, product, category, cart, order, admin
  middleware/   auth (protect/optionalAuth/restrictTo), rateLimiters, notFound, errorHandler
  models/       User, Category, Product, BuilderOption, Cart, Order, Counter
  routes/       one router per API group, assembled in routes/index.js
  services/     authService, categoryService, pricingService, orderService, dashboardService
  seeds/        seedData.js, seed.js, createAdmin.js
  scripts/      smoke-test.js, smoke-orders.js
  utils/        ApiError, token, validators, slugify, escapeRegex, dateParts
  app.js        Express app (no listening)    server.js  starts the server
```
