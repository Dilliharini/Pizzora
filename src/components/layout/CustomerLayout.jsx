import { AnimatePresence, motion } from 'framer-motion'
import { useLocation, useOutlet } from 'react-router-dom'
import Navbar from './Navbar'
import Footer from './Footer'

// Shell for every customer-facing route. Pages render their own <main>.
// useOutlet() captures the current route element, so the OLD page stays on
// screen while it fades out instead of swapping instantly to the new one.
// Keyed by pathname only, so ?query changes (e.g. order tracking) don't re-animate.
export default function CustomerLayout() {
  const outlet = useOutlet()
  const { pathname } = useLocation()

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <Navbar />
      <div className="flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          >
            {outlet}
          </motion.div>
        </AnimatePresence>
      </div>
      <Footer />
    </div>
  )
}
