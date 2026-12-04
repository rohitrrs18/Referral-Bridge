import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export default function Navbar() {
  const { user, logout } = useAuth()
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const handleLogout = () => {
    if (logout) logout()
    setMenuOpen(false)
    navigate('/')
  }

  return (
    <>
      <nav className={`navbar${scrolled ? ' nav-scrolled' : ''}`}>
        <div className="nav-container">
          
          {/* Logo */}
          <Link to="/" className="nav-logo" onClick={() => setMenuOpen(false)}>
            <div className="nav-logo-badge">
              <img src="/logo.png" alt="ReferralBridge" />
            </div>
            <span className="nav-logo-text">ReferralBridge</span>
          </Link>

          {/* Desktop Links */}
          <div className="nav-menu">
            <a href="#home" className="nav-link">Home</a>
            <a href="#problem" className="nav-link">Problem</a>
            <a href="#features" className="nav-link">Features</a>
            <a href="#how-it-works" className="nav-link">How It Works</a>

            {!user ? (
              <>
                <Link to="/login" className="nav-btn nav-btn-outline">Sign In</Link>
                <Link to="/register" className="nav-btn nav-btn-primary">Get Started</Link>
              </>
            ) : (
              <>
                <Link to="/dashboard" className="nav-btn nav-btn-primary">Dashboard</Link>
                <button onClick={handleLogout} className="nav-btn nav-btn-outline">Logout</button>
              </>
            )}
          </div>

          {/* Hamburger — pushes to far right natively */}
          <button
            className="hamburger"
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <i className={`fas ${menuOpen ? 'fa-times' : 'fa-bars'}`} />
          </button>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="mobile-menu">
          <a href="#home" onClick={() => setMenuOpen(false)}>Home</a>
          <a href="#problem" onClick={() => setMenuOpen(false)}>Problem</a>
          <a href="#features" onClick={() => setMenuOpen(false)}>Features</a>
          <a href="#how-it-works" onClick={() => setMenuOpen(false)}>How It Works</a>
          
          {!user ? (
            <>
              <Link to="/login" onClick={() => setMenuOpen(false)}>Sign In</Link>
              <Link to="/register" onClick={() => setMenuOpen(false)}>Get Started</Link>
            </>
          ) : (
            <>
              <Link to="/dashboard" onClick={() => setMenuOpen(false)}>Dashboard</Link>
              <button onClick={handleLogout}>Logout</button>
            </>
          )}
        </div>
      )}

      {/* Navbar Scoped Styles (Fixes Raw Text & Hamburger) */}
      <style>{`
        .navbar {
          position: fixed;
          top: 0; left: 0; right: 0;
          z-index: 1000;
          background: rgba(255, 255, 255, 0.95);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border-bottom: 1px solid #f3f4f6;
          transition: all 0.25s ease;
        }
        .navbar.nav-scrolled {
          box-shadow: 0 8px 24px -12px rgba(15, 23, 42, 0.12);
          background: rgba(255, 255, 255, 0.98);
        }

        /* This is the key to fixing the layout */
        .nav-container {
          display: flex !important;
          align-items: center !important;
          justify-content: space-between !important;
          width: 100%;
          max-width: 1280px;
          margin: 0 auto;
          padding: 0 16px;
          height: 70px;
        }

        .nav-logo {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          text-decoration: none;
          flex-shrink: 0;
        }
        .nav-logo-badge {
          width: 38px; height: 38px;
          border-radius: 10px;
          background: #fff;
          border: 1px solid rgba(229, 231, 235, 0.9);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }
        .nav-logo-badge img { width: 100%; height: 100%; object-fit: contain; }
        .nav-logo-text {
          font-weight: 800;
          font-size: 1.05rem;
          letter-spacing: -0.02em;
          color: #0f172a;
          white-space: nowrap;
        }

        .nav-menu {
          display: flex;
          align-items: center;
          gap: 22px;
        }
        .nav-link {
          text-decoration: none;
          color: #4b5563;
          font-weight: 500;
          font-size: 0.92rem;
          transition: color 0.2s;
        }
        .nav-link:hover { color: #4361ee; }

        .nav-btn {
          padding: 9px 18px;
          border-radius: 9px;
          font-weight: 600;
          font-size: 0.9rem;
          text-decoration: none;
          transition: all 0.2s;
          border: 1px solid transparent;
          cursor: pointer;
          font-family: inherit;
          white-space: nowrap;
        }
        .nav-btn-primary {
          background: linear-gradient(100deg, #4361ee, #7209b7);
          color: #fff;
          box-shadow: 0 8px 18px -10px rgba(67, 97, 238, 0.6);
        }
        .nav-btn-primary:hover { transform: translateY(-1px); }
        .nav-btn-outline {
          background: #fff;
          color: #0f172a;
          border-color: #e5e7eb;
        }
        .nav-btn-outline:hover { background: #f9fafb; }

        /* Hamburger pushed to the right */
        .hamburger {
          display: none;
          align-items: center;
          justify-content: center;
          margin-left: auto;
          padding: 8px 10px;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          background: #fff;
          color: #0f172a;
          cursor: pointer;
          font-size: 1rem;
          line-height: 1;
          flex-shrink: 0;
        }
        .hamburger:hover { background: #f9fafb; border-color: #d1d5db; }

        .mobile-menu {
          position: fixed;
          top: 70px;
          left: 0; right: 0;
          z-index: 999;
          background: #fff;
          border-bottom: 1px solid #e5e7eb;
          display: flex;
          flex-direction: column;
          padding: 12px 16px 20px;
          box-shadow: 0 16px 32px -20px rgba(15, 23, 42, 0.25);
        }
        .mobile-menu a,
        .mobile-menu button {
          padding: 12px 8px;
          text-decoration: none;
          color: #0f172a;
          font-weight: 600;
          font-size: 0.95rem;
          border: none;
          background: transparent;
          text-align: left;
          cursor: pointer;
          border-radius: 8px;
          font-family: inherit;
        }
        .mobile-menu a:hover,
        .mobile-menu button:hover { background: #f9fafb; }

        @media (max-width: 900px) {
          .nav-menu { display: none !important; }
          .hamburger { display: flex !important; }
        }
      `}</style>
    </>
  )
}