import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import toast from 'react-hot-toast'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const { signIn } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!email || !password) {
      toast.error('Invalid username or password!')
      return
    }

    setLoading(true)
    try {
      await signIn({ email, password })
      toast.success('Login successful!')
      navigate('/dashboard')
    } catch (err) {
      console.error('Sign in error:', err)
      toast.error('Invalid username or password!')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-wrapper">
      <div className="auth-container">
        {/* Left Visual Banner: Clean White with Soft Blue Corner Gradient */}
        <div className="auth-visual">
          <img 
            src="/logo.png" 
            alt="ReferralBridge" 
            style={{ height: '85px', maxWidth: '200px', objectFit: 'contain', marginBottom: '16px' }} 
            onError={(e) => { e.target.style.display = 'none' }} 
          />

          <h2 style={{ fontSize: '26px', fontWeight: 700, color: '#1f2937', marginBottom: '8px' }}>
            ReferralBridge
          </h2>
          <p style={{ fontSize: '15px', color: '#4b5563', lineHeight: 1.6, maxWidth: '320px' }}>
            Connect with verified alumni, discover trusted job opportunities, and accelerate your career.
          </p>

          <div style={{ marginTop: '24px', padding: '8px 18px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '20px', color: '#4361ee', fontSize: '0.82rem', fontWeight: 600 }}>
            <i className="fas fa-shield-alt" style={{ marginRight: '6px' }}></i>
            Smart Referral Trust Score Enabled
          </div>
        </div>

        {/* Right Form */}
        <div className="auth-form">
          <div className="logo-header">
            <img src="/logo.png" alt="Logo" style={{ height: '42px', objectFit: 'contain' }} onError={(e) => { e.target.style.display = 'none' }} />
            <span>ReferralBridge</span>
          </div>

          <div className="auth-header">
            <h2>Welcome Back</h2>
            <p>Please enter your credentials to log in.</p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="email">Email or Username</label>
              <input
                id="email"
                type="text"
                placeholder="Enter your email or username (e.g. admin)"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary btn-full" disabled={loading} style={{ marginTop: '10px' }}>
              {loading ? 'Logging in...' : 'Login'}
            </button>
          </form>

          <div style={{ textAlign: 'center', marginTop: '22px', fontSize: '0.9rem', color: '#6c757d' }}>
            Don't have an account? <Link to="/register" style={{ color: '#4361ee', fontWeight: 600 }}>Register</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
