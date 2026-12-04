import React from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, profile, loading } = useAuth()

  const isLocalAdmin = localStorage.getItem('rb_local_admin') === 'true'

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner"></div>
        <p className="text-secondary text-sm">Loading Referral Bridge...</p>
      </div>
    )
  }

  // No user and no local admin -> login
  if (!user && !isLocalAdmin) {
    return <Navigate to="/login" replace />
  }

  // Determine active role
  const activeRole = isLocalAdmin ? 'admin' : profile?.role

  // If role isn't loaded yet but user exists, keep waiting
  if (user && !activeRole) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner"></div>
        <p className="text-secondary text-sm">Loading profile...</p>
      </div>
    )
  }

  // Role gate
  if (allowedRoles && !allowedRoles.includes(activeRole)) {
    if (activeRole === 'admin') return <Navigate to="/dashboard" replace />
    if (activeRole === 'alumni') return <Navigate to="/dashboard" replace />
    return <Navigate to="/dashboard" replace />
  }

  return children ? children : <Outlet />
}