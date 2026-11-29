import React from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()

  // Check for the local admin session fallback
  const isLocalAdmin = localStorage.getItem('rb_local_admin')

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner"></div>
        <p className="text-secondary text-sm">Loading Referral Bridge...</p>
      </div>
    )
  }

  // Allow access if there's a Supabase user OR a local admin session
  if (!user && !isLocalAdmin) {
    return <Navigate to="/login" replace />
  }

  return children
}