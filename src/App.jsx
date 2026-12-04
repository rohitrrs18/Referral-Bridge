import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider, useAuth } from './contexts/AuthContext'

// Components
import ProtectedRoute from './components/ProtectedRoute'

// Pages
import LandingPage from './pages/LandingPage'
import Login from './pages/Login'
import Register from './pages/Register'
import StudentDashboard from './pages/StudentDashboard'
import AlumniDashboard from './pages/AlumniDashboard'
import AdminDashboard from './pages/AdminDashboard'
import ViewProfile from './pages/ViewProfile'

function RoleBasedDashboard() {
  const { profile, loading, user } = useAuth()
  const isLocalAdmin = localStorage.getItem('rb_local_admin') === 'true'

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        fontFamily: 'Poppins, sans-serif',
        background: '#f8fafc',
        color: '#64748b'
      }}>
        <div style={{ width: '40px', height: '40px', border: '4px solid #e2e8f0', borderTopColor: '#4361ee', borderRadius: '50%', animation: 'spin 1s linear infinite', marginBottom: '16px' }}></div>
        <div>Loading workspace...</div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    )
  }

  // Local admin overrides
  if (isLocalAdmin) return <AdminDashboard />

  // If user exists but profile hasn't loaded yet, wait
  if (user && !profile) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <div style={{ width: '36px', height: '36px', border: '3px solid #e2e8f0', borderTopColor: '#4361ee', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    )
  }

  const role = profile?.role
  if (role === 'admin') return <AdminDashboard />
  if (role === 'alumni') return <AlumniDashboard />
  if (role === 'student') return <StudentDashboard />

  // Fallback: no valid role
  return <Navigate to="/login" replace />
}

function AppRoutes() {
  const { user, loading } = useAuth()

  // Prevent the "flash" of the landing page before auth loads
  if (loading) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
        <div style={{ width: '36px', height: '36px', border: '3px solid #e2e8f0', borderTopColor: '#4361ee', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    )
  }

  return (
    <Routes>
      {/* Public Pages: Logged in users are automatically routed to their dashboard */}
      <Route path="/" element={user ? <Navigate to="/dashboard" replace /> : <LandingPage />} />
      <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to="/dashboard" replace /> : <Register />} />
      
      {/* Direct Admin Access Route */}
     <Route path="/admin" element={
  <ProtectedRoute allowedRoles={['admin']}>
    <AdminDashboard />
  </ProtectedRoute>
} />

      {/* Protected Routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <RoleBasedDashboard />
          </ProtectedRoute>
        }
      />
      
      <Route
        path="/alumni"
        element={
          <ProtectedRoute>
            <Navigate to="/dashboard" state={{ tab: 'network' }} replace />
          </ProtectedRoute>
        }
      />
      
      <Route
        path="/profile/:id"
        element={
          <ProtectedRoute>
            <ViewProfile />
          </ProtectedRoute>
        }
      />

      {/* Catch-all fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#ffffff',
              color: '#0f172a',
              borderRadius: '12px',
              boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
              fontFamily: 'inherit',
              fontSize: '0.9rem',
              padding: '12px 20px',
              border: '1px solid #e2e8f0',
            }
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  )
}