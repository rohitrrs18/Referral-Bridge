import React, { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import toast from 'react-hot-toast'

export default function Register() {
  const [searchParams] = useSearchParams()
  const initialRole = searchParams.get('role') === 'alumni' ? 'alumni' : 'student'

  const [userType, setUserType] = useState(initialRole)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const { signUp } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!firstName || !lastName || !username || !email || !password) {
      toast.error('Please fill in all fields!')
      return
    }

    if (password !== confirmPassword) {
      toast.error('Passwords do not match!')
      return
    }

    setLoading(true)
    try {
      const authData = await signUp({
        email,
        password,
        role: userType,
        firstName,
        lastName,
        username
      })

      if (authData?.user && !authData?.session) {
        toast.success('Registration successful! Please check your email to confirm your account, then log in.', { duration: 6000 })
        navigate('/login')
      } else {
        toast.success('Registration successful! Welcome to ReferralBridge.')
        navigate('/dashboard')
      }
    } catch (err) {
      console.error('Registration error:', err)
      if (
        err.message?.toLowerCase().includes('rate limit') ||
        err.error_code === 'over_email_send_rate_limit' ||
        err.status === 429
      ) {
        toast.error(
          'Supabase email limit reached. In Supabase Dashboard, go to Authentication > Providers > Email and turn off "Confirm email" to allow instant signups.',
          { duration: 8000 }
        )
      } else {
        const msg = err.message || 'Registration failed. Please check your credentials.'
        toast.error(msg)
      }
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
            Join ReferralBridge
          </h2>
          <p style={{ fontSize: '15px', color: '#4b5563', lineHeight: 1.6, maxWidth: '320px' }}>
            Connect with college peers & alumni mentors. Access verified career referrals and digital academic lockers.
          </p>

          <div style={{ marginTop: '24px', padding: '8px 18px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '20px', color: '#4361ee', fontSize: '0.82rem', fontWeight: 600 }}>
            <i className="fas fa-user-check" style={{ marginRight: '6px' }}></i>
            Verified Campus Network
          </div>
        </div>

        {/* Right Form */}
        <div className="auth-form">
          <div className="logo-header">
            <img src="/logo.png" alt="Logo" style={{ height: '42px', objectFit: 'contain' }} onError={(e) => { e.target.style.display = 'none' }} />
            <span>ReferralBridge</span>
          </div>

          <div className="auth-header">
            <h2>Create an Account</h2>
            <p>Join our network of students and alumni.</p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="user_type">I am a</label>
              <select
                id="user_type"
                value={userType}
                onChange={(e) => setUserType(e.target.value)}
                required
              >
                <option value="student">Student</option>
                <option value="alumni">Alumni Mentor</option>
              </select>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>First Name</label>
                <input
                  type="text"
                  placeholder="First name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Last Name</label>
                <input
                  type="text"
                  placeholder="Last name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Username</label>
                <input
                  type="text"
                  placeholder="Choose username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Email Address</label>
                <input
                  type="email"
                  placeholder={userType === 'alumni' ? 'alumni@company.com' : 'student@college.edu'}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Password</label>
                <input
                  type="password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Confirm Password</label>
                <input
                  type="password"
                  placeholder="Repeat password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-full" disabled={loading} style={{ marginTop: '10px' }}>
              {loading ? 'Creating Account...' : 'Register'}
            </button>
          </form>

          <div style={{ textAlign: 'center', marginTop: '20px', fontSize: '0.9rem', color: '#6c757d' }}>
            Already have an account? <Link to="/login" style={{ color: '#4361ee', fontWeight: 600 }}>Login</Link>
          </div>
        </div>
      </div>
    </div>
  )
}
