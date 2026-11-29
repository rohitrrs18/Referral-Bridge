import React, { useState, useMemo } from 'react'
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
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)

  const { signUp } = useAuth()
  const navigate = useNavigate()

  // Password strength (0–4)
  const pwStrength = useMemo(() => {
    let s = 0
    if (password.length >= 8) s++
    if (/[A-Z]/.test(password)) s++
    if (/[0-9]/.test(password)) s++
    if (/[^A-Za-z0-9]/.test(password)) s++
    return s
  }, [password])

  const pwLabels = ['Too short', 'Weak', 'Fair', 'Good', 'Strong']
  const pwColors = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#10b981']

  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword
  const passwordsMismatch = confirmPassword.length > 0 && password !== confirmPassword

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
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters.')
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
        toast.error('Supabase email limit reached. In Supabase Dashboard, go to Authentication > Providers > Email and turn off "Confirm email" to allow instant signups.', { duration: 8000 })
      } else {
        toast.error(err.message || 'Registration failed. Please check your credentials.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-wrapper">
      <div className="auth-container">
        {/* ===== Left Visual Banner ===== */}
        <div className="auth-visual">
          <img
            src="/logo.png"
            alt="ReferralBridge"
            className="auth-visual-logo"
            onError={(e) => { e.target.style.display = 'none' }}
          />
          <h2 className="auth-visual-title">Join ReferralBridge</h2>
          <p className="auth-visual-text">
            Connect with college peers &amp; alumni mentors. Access verified career referrals and digital academic lockers.
          </p>
          <div className="auth-trust-pill">
            <i className="fas fa-user-check"></i>
            <span>Verified Campus Network</span>
          </div>
        </div>

        {/* ===== Right Form ===== */}
        <div className="auth-form">
          <div className="logo-header">
            <img src="/logo.png" alt="Logo" onError={(e) => { e.target.style.display = 'none' }} />
            <span>ReferralBridge</span>
          </div>

          <div className="auth-header">
            <h2>Create an Account</h2>
            <p>Join our network of students and alumni.</p>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label>I am a</label>
              <div className="role-switch" role="tablist">
                <button
                  type="button"
                  role="tab"
                  className={`role-option ${userType === 'student' ? 'active' : ''}`}
                  onClick={() => setUserType('student')}
                >
                  <i className="fas fa-user-graduate"></i>
                  <span>Student</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  className={`role-option ${userType === 'alumni' ? 'active' : ''}`}
                  onClick={() => setUserType('alumni')}
                >
                  <i className="fas fa-user-tie"></i>
                  <span>Alumni Mentor</span>
                </button>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="firstName">First Name</label>
                <div className="input-wrap">
                  <i className="fas fa-user input-icon"></i>
                  <input id="firstName" type="text" autoComplete="given-name" placeholder="First name" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="lastName">Last Name</label>
                <div className="input-wrap">
                  <i className="fas fa-user input-icon"></i>
                  <input id="lastName" type="text" autoComplete="family-name" placeholder="Last name" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
                </div>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="username">Username</label>
                <div className="input-wrap">
                  <i className="fas fa-at input-icon"></i>
                  <input id="username" type="text" autoComplete="username" autoCapitalize="none" placeholder="Choose username" value={username} onChange={(e) => setUsername(e.target.value)} required />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="email">Email Address</label>
                <div className="input-wrap">
                  <i className="fas fa-envelope input-icon"></i>
                  <input id="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" placeholder="student@college.edu" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="password">Password</label>
                <div className="input-wrap">
                  <i className="fas fa-lock input-icon"></i>
                  <input id="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                  <button type="button" className="pw-toggle" onClick={() => setShowPassword((v) => !v)} tabIndex={-1}>
                    <i className={`fas fa-${showPassword ? 'eye-slash' : 'eye'}`}></i>
                  </button>
                </div>
                {password.length > 0 && (
                  <div className="pw-strength">
                    <div className="pw-strength-bar">
                      <div className="pw-strength-fill" style={{ width: `${(pwStrength / 4) * 100}%`, background: pwColors[pwStrength] }} />
                    </div>
                  </div>
                )}
              </div>
              <div className="form-group">
                <label htmlFor="confirmPassword">Confirm Password</label>
                <div className="input-wrap">
                  <i className="fas fa-lock input-icon"></i>
                  <input id="confirmPassword" type={showConfirm ? 'text' : 'password'} autoComplete="new-password" placeholder="Repeat password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
                  <button type="button" className="pw-toggle" onClick={() => setShowConfirm((v) => !v)} tabIndex={-1}>
                    <i className={`fas fa-${showConfirm ? 'eye-slash' : 'eye'}`}></i>
                  </button>
                </div>
                {confirmPassword.length > 0 && (
                  <div className="pw-match" style={{ color: passwordsMatch ? '#10b981' : '#ef4444' }}>
                    <i className={`fas fa-${passwordsMatch ? 'check-circle' : 'times-circle'}`}></i>
                    {passwordsMatch ? 'Passwords match' : 'Passwords do not match'}
                  </div>
                )}
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
              {loading ? <><span className="spinner"></span> Creating Account...</> : 'Register'}
            </button>
          </form>

          <div className="auth-footer">
            Already have an account? <Link to="/login">Login</Link>
          </div>
        </div>
      </div>

      {/* ================= Scoped Styles ================= */}
      <style>{`
        .auth-wrapper *,
        .auth-wrapper *::before,
        .auth-wrapper *::after { box-sizing: border-box; }

        .auth-wrapper {
          min-height: 100vh;
          min-height: 100dvh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          background: #f8fafc;
          background-image:
            radial-gradient(circle at 0% 0%, #eff6ff 0%, transparent 45%),
            radial-gradient(circle at 100% 100%, #f0f9ff 0%, transparent 45%);
          font-family: inherit;
        }

        .auth-container {
          display: grid;
          grid-template-columns: 1fr 1.25fr; /* Gives slightly more room to the form */
          width: 100%;
          max-width: 880px; /* REDUCED: from 1000px to 880px to prevent overly wide inputs */
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 24px;
          overflow: hidden;
          box-shadow:
            0 4px 6px -1px rgba(15, 23, 42, 0.04),
            0 24px 48px -12px rgba(15, 23, 42, 0.12);
        }

        /* ---------- Left Visual ---------- */
        .auth-visual {
          position: relative;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center; /* CHANGED: center aligned for better balance */
          text-align: center;  /* CHANGED: center aligned */
          padding: 48px 36px;
          background: #ffffff;
          background-image:
            radial-gradient(circle at 100% 0%, #dbeafe 0%, transparent 55%),
            linear-gradient(135deg, #eff6ff 0%, #ffffff 60%);
          border-right: 1px solid #e2e8f0;
          overflow: hidden;
        }
        .auth-visual-logo {
          height: 80px;
          max-width: 180px;
          object-fit: contain;
          margin-bottom: 20px;
        }
        .auth-visual-title {
          font-size: 1.65rem;
          font-weight: 800;
          color: #0f172a;
          margin: 0 0 12px;
          letter-spacing: -0.02em;
        }
        .auth-visual-text {
          font-size: 0.92rem;
          color: #475569;
          line-height: 1.6;
          max-width: 290px;
          margin: 0 auto;
        }
        .auth-trust-pill {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          margin-top: 24px;
          padding: 8px 16px;
          background: #eff6ff;
          border: 1px solid #bfdbfe;
          border-radius: 999px;
          color: #4361ee;
          font-size: 0.8rem;
          font-weight: 600;
        }

        /* ---------- Right Form ---------- */
        .auth-form {
          padding: 40px 44px;
          display: flex;
          flex-direction: column;
          justify-content: center;
          background: #ffffff;
        }
        .logo-header {
          display: none; /* Hidden on desktop, shown on mobile */
          align-items: center;
          gap: 10px;
          margin-bottom: 24px;
        }
        .logo-header img { height: 38px; object-fit: contain; }
        .logo-header span { font-size: 1.05rem; font-weight: 800; color: #0f172a; letter-spacing: -0.02em; }
        
        .auth-header { margin-bottom: 24px; text-align: left; }
        .auth-header h2 { font-size: 1.5rem; font-weight: 800; color: #0f172a; margin: 0 0 6px; letter-spacing: -0.02em; }
        .auth-header p { color: #64748b; font-size: 0.9rem; margin: 0; }

        /* ---------- Role switch ---------- */
        .role-switch {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 6px;
          background: #f1f5f9;
          padding: 5px;
          border-radius: 12px;
        }
        .role-option {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 10px 12px;
          border-radius: 9px;
          border: 1px solid transparent;
          background: transparent;
          color: #64748b;
          font-family: inherit;
          font-size: 0.88rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
          white-space: nowrap;
        }
        .role-option i { font-size: 0.95rem; }
        .role-option:hover { color: #0f172a; }
        .role-option.active {
          background: #ffffff;
          color: #4361ee;
          box-shadow: 0 2px 8px rgba(67, 97, 238, 0.15);
        }

        /* ---------- Form controls ---------- */
        .form-group { margin-bottom: 14px; }
        .form-group label {
          display: block;
          font-size: 0.8rem;
          font-weight: 600;
          color: #334155;
          margin-bottom: 6px;
        }
        .form-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }
        .input-wrap {
          position: relative;
          display: flex;
          align-items: center;
        }
        .input-icon {
          position: absolute;
          left: 14px;
          color: #94a3b8;
          font-size: 0.85rem;
          pointer-events: none;
        }
        .input-wrap input {
          width: 100%;
          padding: 11px 14px 11px 38px;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          font-size: 0.9rem;
          font-family: inherit;
          color: #0f172a;
          background: #f8fafc;
          transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
          min-width: 0;
        }
        .input-wrap input::placeholder { color: #94a3b8; }
        .input-wrap input:focus {
          outline: none;
          background: #ffffff;
          border-color: #4361ee;
          box-shadow: 0 0 0 4px rgba(67, 97, 238, 0.12);
        }
        .input-wrap input[type="password"],
        .input-wrap input[type="text"].pw-input {
          padding-right: 40px; /* Room for the eye icon */
        }
        .pw-toggle {
          position: absolute;
          right: 6px;
          width: 32px;
          height: 32px;
          display: flex;
          align-items: center;
          justify-content: center;
          border: none;
          background: transparent;
          color: #64748b;
          cursor: pointer;
          border-radius: 8px;
          transition: background 0.2s, color 0.2s;
        }
        .pw-toggle:hover { background: #f1f5f9; color: #0f172a; }

        /* Password strength */
        .pw-strength {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-top: 6px;
        }
        .pw-strength-bar {
          flex: 1;
          height: 4px;
          background: #e2e8f0;
          border-radius: 2px;
          overflow: hidden;
        }
        .pw-strength-fill {
          height: 100%;
          border-radius: 2px;
          transition: width 0.25s, background 0.25s;
        }
        .pw-match {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-top: 6px;
          font-size: 0.75rem;
          font-weight: 600;
        }

        /* ---------- Buttons ---------- */
        .btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 12px 18px;
          font-size: 0.92rem;
          font-weight: 600;
          font-family: inherit;
          border-radius: 10px;
          border: 1px solid transparent;
          cursor: pointer;
          transition: transform 0.15s, box-shadow 0.2s, background 0.2s;
          text-decoration: none;
          line-height: 1.4;
          white-space: nowrap;
        }
        .btn-full { width: 100%; }
        .btn-primary {
          background: #4361ee;
          color: #ffffff;
          box-shadow: 0 4px 12px -4px rgba(67, 97, 238, 0.5);
          margin-top: 8px;
        }
        .btn-primary:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 8px 18px -4px rgba(67, 97, 238, 0.55);
        }
        .btn:disabled { opacity: 0.7; cursor: not-allowed; }
        .spinner {
          width: 14px;
          height: 14px;
          border: 2px solid rgba(255, 255, 255, 0.35);
          border-top-color: #ffffff;
          border-radius: 50%;
          animation: authSpin 0.7s linear infinite;
        }
        @keyframes authSpin { to { transform: rotate(360deg); } }

        /* ---------- Footer ---------- */
        .auth-footer {
          text-align: center;
          margin-top: 18px;
          font-size: 0.88rem;
          color: #64748b;
        }
        .auth-footer a {
          color: #4361ee;
          font-weight: 600;
          text-decoration: none;
        }
        .auth-footer a:hover { text-decoration: underline; }

        /* ==========================================================
           RESPONSIVE
           ========================================================== */

        @media (max-width: 860px) {
          .auth-container { max-width: 680px; grid-template-columns: 1fr; }
          .auth-visual { display: none; }
          .logo-header { display: flex; }
          .auth-form { padding: 36px 32px; }
        }

        @media (max-width: 540px) {
          .auth-wrapper { padding: 16px; align-items: flex-start; }
          .auth-form { padding: 28px 20px; }
          .form-row { grid-template-columns: 1fr; gap: 0; }
          .auth-header h2 { font-size: 1.35rem; }
        }

        @media (max-width: 400px) {
          .input-wrap input { font-size: 16px; } /* Prevents iOS zoom */
          .role-option { font-size: 0.8rem; padding: 8px; }
          .role-option i { display: none; }
        }
      `}</style>
    </div>
  )
}