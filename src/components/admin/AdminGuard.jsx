import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { LoaderCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

export default function AdminGuard() {
  const { user, isReady } = useAuth()
  const location = useLocation()

  if (!isReady) {
    return (
      <div className="grid min-h-screen place-items-center bg-bg text-accent">
        <LoaderCircle className="animate-spin" size={28} aria-label="Checking session" />
      </div>
    )
  }
  if (!user || user.role !== 'admin') {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  }
  return <Outlet />
}
