# PIZZORA — Premium Pizza Ordering & Inventory Platform (Frontend)

A dark-luxury, fully interactive frontend for a pizza ordering and inventory management
platform: a **customer storefront** and an **admin dashboard**, built with React, Vite and
Tailwind CSS. It runs entirely on **mock data in your browser** today and is structured so a
Node.js + Express + MongoDB backend can be connected later without rewriting the UI.

> **Demo mode.** Authentication, payments, orders and stock are simulated. Nothing is secure
> and no real payment is processed. Every demo surface is labelled in the UI.

## Tech stack

React 18 · Vite · Tailwind CSS v4 · Framer Motion · React Router · Lucide icons ·
Recharts · React Hot Toast · Context API

## Getting started

```bash
npm install
cp .env.example .env     # optional — defaults already run in demo mode
npm run dev              # http://localhost:5173
npm run build            # production build
npm run lint
```

### Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api` | Base URL of the Express API |
| `VITE_USE_MOCK_DATA` | `true` | `false` makes the services call the real API |

Every `VITE_*` value is public in the built JavaScript. **Never put secrets in them** (JWT
secret, Razorpay key secret, database URI). Those belong on the server.

## Routes

**Customer** — `/`, `/menu`, `/pizza-builder`, `/cart`, `/checkout`, `/order-tracking`,
`/about`, `/login`, `/register`, `/forgot-password`

**Admin** — `/admin/login`, `/admin/dashboard`, `/admin/orders`, `/admin/inventory`,
`/admin/alerts`, `/admin/settings`

Admin routes sit behind `AdminGuard`, a **frontend placeholder**. Real authorization (JWT +
role checks on every `/api/admin/*` request) must be enforced by the backend.

## Try the demo flow

1. Build a custom pizza at `/pizza-builder` (watch the live preview and price) and add it to the cart.
2. Check out (mock payment). You land on `/order-tracking?id=PZR-…`.
3. Open `/admin/login` in another tab (any email/password works in demo mode) → **Orders** → change the status.
   The customer's tracking page updates live.
4. In **Inventory**, restock an ingredient. In **Stock Alerts**, watch alerts appear and clear.
5. **Settings → Reset Demo Data** restores everything.

## Architecture

```
src/
  components/  ui/ (Button, Modal, Toggle, Skeleton…)  layout/  customer/  admin/
  pages/       customer/  auth/  admin/
  context/     Auth · Cart · Order · Inventory · AdminSettings · Alerts
  hooks/       usePersistedState · useOrderTracking · useProducts
  services/    api · auth · product · order · inventory · payment
  data/        products · mockOrders · mockInventory · mockDashboard · mockUsers
  utils/       format · pizzaLayout
```

- **Contexts** hold app state. Orders, stock, settings and alert-read flags persist to
  `localStorage` and sync across browser tabs (that is what makes the demo feel live).
- **Services** are the only code that talks to the backend. With `VITE_USE_MOCK_DATA=true`
  they return mock data after a short simulated delay, so loading and error states are real.
- **Alerts** are derived from the live order and stock stores and never go stale.
- The pizza builder preview is drawn in code (SVG), so it can never show a broken image.

## Backend integration map

| Endpoint | Service method | Used by |
| --- | --- | --- |
| `POST /api/auth/register` · `login` · `forgot-password` | `authService` | auth pages, `AuthContext` |
| `GET /api/products`, `/:id` | `productService.getProducts / getProduct` | `useProducts` → Menu |
| `POST /api/orders` | `orderService.createOrder` | `OrderContext.createOrder` ← Checkout |
| `GET /api/orders/:id` · `/my-orders` | `orderService.getOrder / getMyOrders` | `useOrderTracking` |
| `POST /api/payments/create-order` · `verify` | `paymentService` | Checkout |
| `GET /api/admin/dashboard` | `orderService.getAdminDashboard` | Admin dashboard |
| `GET /api/admin/orders` · `PATCH …/:id/status` | `orderService.getAdminOrders / updateOrderStatus` | `OrderContext` |
| `GET/POST /api/admin/inventory` · `PATCH …/:id` | `inventoryService` | `InventoryContext` |

**Where the swap happens:** the services already implement both modes. The remaining step
is to make `OrderContext` and `InventoryContext` call them (and replace the localStorage
sync with Socket.IO events inside `useOrderTracking`). Each context documents its seam.
The backend should also re-calculate prices and totals, decrement stock after a paid order,
and raise low-stock alerts (node-cron).

## Known limitations (by design for now)

- No real authentication, payments, email or real-time connection.
- Dashboard charts use sample weekly figures; stat cards use live demo data.
- Footer social links point to the platforms' home pages until real profiles exist.
