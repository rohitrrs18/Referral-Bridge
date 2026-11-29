import React, { useState, useEffect, useRef } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export default function Navbar() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const menuRef = useRef(null)
  const toggleRef = useRef(null)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [mobileMenuOpen])

  useEffect(() => { setMobileMenuOpen(false) }, [location.pathname])

  useEffect(() => {
    if (!mobileMenuOpen) return
    const onKey = (e) => e.key === 'Escape' && setMobileMenuOpen(false)
    const onClick = (e) => {
      if (
        menuRef.current && !menuRef.current.contains(e.target) &&
        toggleRef.current && !toggleRef.current.contains(e.target)
      ) {
        setMobileMenuOpen(false)
      }
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [mobileMenuOpen])

  const handleLogout = async () => {
    try {
      await signOut()
      setMobileMenuOpen(false)
      navigate('/login')
    } catch (err) {
      console.error('Logout error:', err)
    }
  }

  const closeMenu = () => setMobileMenuOpen(false)

  return (
    <nav className={`navbar ${scrolled ? 'navbar-scrolled' : ''}`}>
      <div className="nav-container">
        
        {/* 1. LOGO (Far Left) */}
        <Link
          to={user ? '/dashboard' : '/'}
          className="nav-logo"
          onClick={closeMenu}
          aria-label="ReferralBridge home"
        >
          <span className="nav-logo-badge">
            <img
              src="/logo.png"
              alt=""
              onError={(e) => { e.currentTarget.style.display = 'none' }}
            />
          </span>
          <span className="nav-logo-text">ReferralBridge</span>
        </Link>

        {/* 2. CENTER MENU (Middle) */}
        <div
          id="nav-menu"
          ref={menuRef}
          className={`nav-menu ${mobileMenuOpen ? 'mobile-open' : ''}`}
        >
          {user ? (
            <>
              <Link to="/dashboard" className="nav-link" onClick={closeMenu}>
                <i className="fas fa-th-large" aria-hidden="true" />
                <span>Dashboard</span>
              </Link>
              <Link to="/dashboard" state={{ tab: 'network' }} className="nav-link" onClick={closeMenu}>
                <i className="fas fa-users" aria-hidden="true" />
                <span>Alumni Mentors</span>
              </Link>
              <Link to="/dashboard" state={{ tab: 'messages' }} className="nav-link" onClick={closeMenu}>
                <i className="fas fa-comments" aria-hidden="true" />
                <span>Messages</span>
              </Link>
              <div className="nav-auth-mobile">
                <button onClick={handleLogout} className="btn btn-outline btn-sm">
                  <i className="fas fa-sign-out-alt" aria-hidden="true" />
                  <span>Logout</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <a href="/#home" className="nav-link" onClick={closeMenu}>Home</a>
              <a href="/#problem" className="nav-link" onClick={closeMenu}>About</a>
              <a href="/#features" className="nav-link" onClick={closeMenu}>Features</a>
              <a href="/#how-it-works" className="nav-link" onClick={closeMenu}>How It Works</a>
            </>
          )}
        </div>

        {/* 3. AUTH BUTTONS (Far Right) */}
        <div className="nav-actions">
          {user ? (
            <div className="desktop-only">
              <button onClick={handleLogout} className="btn btn-outline btn-sm nav-logout">
                <i className="fas fa-sign-out-alt" aria-hidden="true" />
                <span>Logout</span>
              </button>
            </div>
          ) : (
            <div className="nav-auth desktop-only">
              <Link to="/login" className="btn btn-outline btn-sm" onClick={closeMenu}>
                Sign In
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm" onClick={closeMenu}>
                Get Started
              </Link>
            </div>
          )}

          {/* Mobile toggle (Far Right Corner on mobile) */}
          <button
            ref={toggleRef}
            className={`nav-toggle-btn ${mobileMenuOpen ? 'open' : ''}`}
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="nav-menu"
          >
            <span className="bar" />
            <span className="bar" />
            <span className="bar" />
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="nav-backdrop" onClick={closeMenu} aria-hidden="true" />
      )}

      {/* ================= Scoped styles ================= */}
      <style>{`
        /* ---------- Navbar Base (Transparent) ---------- */
        .navbar {
          position: fixed; /* Fixed to blend with hero */
          top: 0;
          left: 0;
          right: 0;
          z-index: 1000;
          width: 100%;
          background: transparent;
          border-bottom: 1px solid transparent;
          transition: background 0.3s ease, border-color 0.3s ease, box-shadow 0.3s ease, backdrop-filter 0.3s ease;
        }
        
        /* Frosted glass effect when scrolling */
        .navbar-scrolled {
          background: rgba(255, 255, 255, 0.85);
          backdrop-filter: saturate(180%) blur(16px);
          -webkit-backdrop-filter: saturate(180%) blur(16px);
          border-bottom-color: rgba(229, 231, 235, 0.6);
          box-shadow: 0 8px 32px -16px rgba(15, 23, 42, 0.1);
        }

        /* ---------- Wide Grid Layout ---------- */
        .nav-container {
          width: 100%;
          max-width: 1600px; /* Broader */
          margin: 0 auto;
          padding: 0 48px;
          height: 88px;
          display: grid;
          grid-template-columns: 1fr auto 1fr; /* Logo Left, Links Center, Auth Right */
          align-items: center;
          gap: 24px;
        }

        /* ---------- Logo (Left) ---------- */
        .nav-logo {
          display: inline-flex;
          align-items: center;
          gap: 12px;
          text-decoration: none;
          justify-self: start;
          transition: opacity .2s;
        }
        .nav-logo:hover { opacity: .82; }
        .nav-logo-badge {
          width: 44px;
          height: 44px;
          border-radius: 12px;
          background: #fff;
          border: 1px solid rgba(229, 231, 235, 0.8);
          padding: 5px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          box-shadow: 0 4px 12px rgba(15, 23, 42, .04);
        }
        .nav-logo-badge img { width: 100%; height: 100%; object-fit: contain; }
        .nav-logo-text {
          font-size: 1.15rem;
          font-weight: 800;
          letter-spacing: -.025em;
          color: #0f172a;
          white-space: nowrap;
        }

        /* ---------- Center Menu ---------- */
        .nav-menu {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          justify-self: center;
        }

        .nav-link {
          position: relative;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 18px;
          font-size: 0.95rem;
          font-weight: 600;
          color: #475569;
          text-decoration: none;
          white-space: nowrap;
          transition: color 0.2s ease;
        }
        
        /* Animated Underline */
        .nav-link::after {
          content: '';
          position: absolute;
          bottom: 4px;
          left: 18px;
          right: 18px;
          height: 2px;
          background: linear-gradient(90deg, #4361ee, #7209b7);
          border-radius: 2px;
          transform: scaleX(0);
          transform-origin: center;
          transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .nav-link:hover { color: #0f172a; }
        .nav-link:hover::after { transform: scaleX(1); }
        .nav-link i { font-size: .85rem; color: #94a3b8; transition: color 0.2s; }
        .nav-link:hover i { color: #4361ee; }

        /* ---------- Auth Buttons (Right) ---------- */
        .nav-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          justify-self: end;
          gap: 16px;
        }

        .nav-auth {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        /* ---------- Buttons ---------- */
        .btn-sm {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 10px 22px;
          font-size: 0.88rem;
          font-weight: 600;
          font-family: inherit;
          border-radius: 10px;
          text-decoration: none;
          cursor: pointer;
          white-space: nowrap;
          transition: transform 0.2s, box-shadow 0.2s, background 0.2s, border-color 0.2s;
        }
        
        .btn-primary {
          background: linear-gradient(100deg, #4361ee, #7209b7);
          color: #fff;
          border: none;
          box-shadow: 0 8px 20px -8px rgba(67, 97, 238, 0.5);
        }
        .btn-primary:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 24px -8px rgba(114, 9, 183, 0.55);
        }
        
        .btn-outline {
          background: rgba(255, 255, 255, 0.5);
          color: #0f172a;
          border: 1px solid #cbd5e1;
        }
        .btn-outline:hover { 
          background: #fff; 
          border-color: #94a3b8; 
        }
        
        .nav-logout i { color: #64748b; }

        /* Mobile Auth (Hidden on Desktop) */
        .nav-auth-mobile { display: none; }

        /* ---------- Hamburger ---------- */
        .nav-toggle-btn {
          display: none;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          gap: 5px;
          width: 44px;
          height: 44px;
          background: rgba(255, 255, 255, 0.5);
          border: 1px solid #cbd5e1;
          border-radius: 12px;
          cursor: pointer;
          transition: background 0.2s, border-color 0.2s;
        }
        .nav-toggle-btn:hover { background: #fff; border-color: #94a3b8; }
        .nav-toggle-btn .bar {
          display: block;
          height: 2px;
          width: 20px;
          background: #0f172a;
          border-radius: 2px;
          transition: transform 0.3s ease, opacity 0.25s ease;
        }
        .nav-toggle-btn.open .bar:nth-child(1) { transform: translateY(7px) rotate(45deg); }
        .nav-toggle-btn.open .bar:nth-child(2) { opacity: 0; }
        .nav-toggle-btn.open .bar:nth-child(3) { transform: translateY(-7px) rotate(-45deg); }

        /* ---------- Backdrop ---------- */
        .nav-backdrop {
          display: none;
          position: fixed;
          inset: 88px 0 0 0;
          background: rgba(15, 23, 42, 0.4);
          backdrop-filter: blur(4px);
          z-index: 999;
          animation: fadeIn 0.3s ease;
        }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }

        /* ---------- Tablet ---------- */
        @media (max-width: 1100px) {
          .nav-container { padding: 0 32px; }
          .nav-link { padding: 10px 14px; font-size: 0.9rem; }
          .btn-sm { padding: 9px 16px; }
        }

        /* ---------- Mobile & Tablet Breakpoint ---------- */
        @media (max-width: 960px) {
          .nav-toggle-btn { display: flex; }
          .desktop-only { display: none !important; }

          .nav-menu {
            position: absolute;
            top: 88px;
            left: 0;
            right: 0;
            flex-direction: column;
            align-items: stretch;
            justify-content: flex-start;
            gap: 4px;
            padding: 24px 32px 32px;
            background: #ffffff;
            border-bottom: 1px solid #e2e8f0;
            box-shadow: 0 24px 48px -12px rgba(15, 23, 42, 0.15);
            transform: translateY(-12px);
            opacity: 0;
            pointer-events: none;
            transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease;
            z-index: 1001;
          }
          .nav-menu.mobile-open {
            transform: translateY(0);
            opacity: 1;
            pointer-events: auto;
          }

          .nav-link { 
            padding: 14px 16px; 
            border-radius: 10px; 
            font-size: 1rem; 
          }
          .nav-link::after { display: none; } /* Disable underline on mobile */
          .nav-link:hover { background: #f1f5f9; }

          /* Show Auth Buttons inside the mobile menu */
          .nav-auth-mobile {
            display: flex;
            flex-direction: column;
            margin-top: 16px;
            padding-top: 20px;
            border-top: 1px solid #e2e8f0;
          }
          .nav-auth-mobile .btn-sm { width: 100%; padding: 14px; font-size: 1rem; }

          .nav-backdrop { display: block; }
        }

        @media (max-width: 480px) {
          .nav-container { height: 72px; padding: 0 20px; }
          .nav-menu { top: 72px; padding: 20px; }
          .nav-backdrop { inset: 72px 0 0 0; }
          .nav-logo-text { font-size: 1.05rem; }
        }
      `}</style>
    </nav>
  )
}