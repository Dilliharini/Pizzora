import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { Toaster } from 'react-hot-toast'

import { AuthProvider } from './context/AuthContext'
import { CartProvider } from './context/CartContext'
import { OrderProvider } from './context/OrderContext'
import { InventoryProvider } from './context/InventoryContext'

import ScrollToTop from './components/layout/ScrollToTop'
import CustomerLayout from './components/layout/CustomerLayout'

const Home = lazy(() => import('./pages/customer/Home'))
const Menu = lazy(() => import('./pages/customer/Menu'))
const PizzaBuilder = lazy(() => import('./pages/customer/PizzaBuilder'))
const Cart = lazy(() => import('./pages/customer/Cart'))
const Checkout = lazy(() => import('./pages/customer/Checkout'))
const OrderTracking = lazy(() => import('./pages/customer/OrderTracking'))
const About = lazy(() => import('./pages/customer/About'))
const NotFound = lazy(() => import('./pages/customer/NotFound'))

const Login = lazy(() => import('./pages/auth/Login'))
const Register = lazy(() => import('./pages/auth/Register'))
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'))

const AdminLogin = lazy(() => import('./pages/admin/AdminLogin'))
const AdminRouteShell = lazy(() => import('./components/admin/AdminRouteShell'))
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'))
const AdminOrders = lazy(() => import('./pages/admin/AdminOrders'))
const AdminProducts = lazy(() => import('./pages/admin/AdminProducts'))
const AdminInventory = lazy(() => import('./pages/admin/AdminInventory'))
const AdminIngredients = lazy(() => import('./pages/admin/AdminIngredients'))
const AdminAlerts = lazy(() => import('./pages/admin/AdminAlerts'))
const AdminSettings = lazy(() => import('./pages/admin/AdminSettings'))

function RouteLoadingFallback() {
  return (
    <div className="grid min-h-[50vh] place-items-center text-sm font-medium text-muted" role="status">
      Loading page…
    </div>
  )
}

export default function App() {
  return (
    // reducedMotion="user": Framer Motion animations respect the OS
    // "reduce motion" setting (the CSS rule in index.css can't reach JS-driven motion).
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AuthProvider>
          <CartProvider>
            <InventoryProvider>
            <OrderProvider>
              <ScrollToTop />
              <Suspense fallback={<RouteLoadingFallback />}>
                <Routes>
                {/* ---------- Customer application ---------- */}
                <Route element={<CustomerLayout />}>
                  <Route index element={<Home />} />
                  <Route path="menu" element={<Menu />} />
                  <Route path="pizza-builder" element={<PizzaBuilder />} />
                  <Route path="cart" element={<Cart />} />
                  <Route path="checkout" element={<Checkout />} />
                  <Route path="order-tracking" element={<OrderTracking />} />
                  <Route path="about" element={<About />} />
                  <Route path="login" element={<Login />} />
                  <Route path="register" element={<Register />} />
                  <Route path="forgot-password" element={<ForgotPassword />} />
                  <Route path="*" element={<NotFound />} />
                </Route>

                {/* ---------- Admin dashboard ---------- */}
                <Route path="/admin/login" element={<AdminLogin />} />
                <Route path="/admin" element={<AdminRouteShell />}>
                  <Route index element={<Navigate to="dashboard" replace />} />
                  <Route path="dashboard" element={<AdminDashboard />} />
                  <Route path="orders" element={<AdminOrders />} />
                  <Route path="products" element={<AdminProducts />} />
                  <Route path="inventory" element={<AdminInventory />} />
                  <Route path="ingredients" element={<AdminIngredients />} />
                  <Route path="alerts" element={<AdminAlerts />} />
                  <Route path="settings" element={<AdminSettings />} />
                </Route>
                </Routes>
              </Suspense>

              <Toaster
                position="bottom-center"
                toastOptions={{
                  duration: 2800,
                  style: {
                    background: '#24211e',
                    color: '#f8f1e8',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '14px',
                    fontSize: '14px',
                    fontWeight: 600,
                  },
                  success: { iconTheme: { primary: '#e94b32', secondary: '#f8f1e8' } },
                }}
              />
            </OrderProvider>
            </InventoryProvider>
          </CartProvider>
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>
  )
}
