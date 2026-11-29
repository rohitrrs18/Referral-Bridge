import React from 'react'
import { Link } from 'react-router-dom'

export default function Footer() {
  const marqueeItems = [
    'REFERRAL BRIDGE',
    'CONNECT STUDENTS & ALUMNI',
    'VERIFIED JOB REFERRALS',
    'DIGITAL ACADEMIC LOCKER',
    'ATS RESUME BUILDER',
    'CAREER ACCELERATION',
  ]

  const renderMarqueeContent = (keyPrefix) => (
    <div className="footer-marquee-group" key={keyPrefix}>
      {marqueeItems.map((text, idx) => (
        <span key={`${keyPrefix}-${idx}`} className="marquee-item">
          <span className="marquee-text">{text}</span>
          <span className="marquee-dot" />
        </span>
      ))}
    </div>
  )

  return (
    <footer className="unique-footer">
      {/* Marquee */}
      <div className="footer-marquee-container" aria-hidden="true">
        <div className="footer-marquee">
          {renderMarqueeContent('set1')}
          {renderMarqueeContent('set2')}
        </div>
      </div>

      {/* Main */}
      <div className="footer-main">
        <div className="footer-container">
          {/* Brand */}
          <div className="footer-col brand-col">
            <Link to="/" className="footer-brand">
              <span className="footer-logo-badge">
                <img
                  src="/logo.png"
                  alt="ReferralBridge"
                  onError={(e) => { e.currentTarget.style.display = 'none' }}
                />
              </span>
              <span className="footer-brand-title">ReferralBridge</span>
            </Link>
            <p className="footer-desc">
              A trusted campus-to-career platform connecting ambitious students
              with verified alumni for authentic mentorship, ATS-optimized resumes,
              and real company referrals.
            </p>
            <div className="footer-socials">
              <a href="#" aria-label="LinkedIn"><i className="fab fa-linkedin-in" /></a>
              <a href="#" aria-label="Twitter"><i className="fab fa-x-twitter" /></a>
              <a href="#" aria-label="Instagram"><i className="fab fa-instagram" /></a>
              <a href="#" aria-label="GitHub"><i className="fab fa-github" /></a>
            </div>
          </div>

          {/* Product */}
          <div className="footer-col">
            <h4>Product</h4>
            <ul>
              <li><Link to="/dashboard">Job Referrals</Link></li>
              <li><Link to="/dashboard">Resume Builder</Link></li>
              <li><Link to="/dashboard">Resume Scanner</Link></li>
              <li><Link to="/dashboard">Academic Locker</Link></li>
              <li><Link to="/dashboard">Mentor Chat</Link></li>
            </ul>
          </div>

          {/* Company */}
          <div className="footer-col">
            <h4>Company</h4>
            <ul>
              <li><a href="/#about">About Us</a></li>
              <li><Link to="/alumni">Alumni Directory</Link></li>
              <li><a href="/#how-it-works">How It Works</a></li>
              <li><a href="/#careers">Careers</a></li>
              <li><a href="/#contact">Contact</a></li>
            </ul>
          </div>

          {/* Resources */}
          <div className="footer-col">
            <h4>Resources</h4>
            <ul>
              <li><a href="/#blog">Blog</a></li>
              <li><a href="/#help">Help Center</a></li>
              <li><a href="/#privacy">Privacy Policy</a></li>
              <li><a href="/#terms">Terms of Service</a></li>
              <li><a href="/#security">Security</a></li>
            </ul>
          </div>
        </div>

        {/* CTA strip */}
        <div className="footer-cta-strip">
          <div>
            <h5>Ready to accelerate your career?</h5>
            <p>Join thousands of students and alumni building real connections.</p>
          </div>
          <div className="footer-cta-buttons">
            <Link to="/register?role=student" className="btn btn-primary">
              <i className="fas fa-user-graduate" /> Get Started
            </Link>
            <Link to="/register?role=alumni" className="btn btn-outline">
              <i className="fas fa-briefcase" /> Become a Mentor
            </Link>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="footer-bottom">
          <p>&copy; {new Date().getFullYear()} ReferralBridge, Inc. All rights reserved.</p>
          <div className="footer-bottom-links">
            <a href="#privacy">Privacy</a>
            <span>·</span>
            <a href="#terms">Terms</a>
            <span>·</span>
            <a href="#cookies">Cookies</a>
            <span>·</span>
            <a href="#sitemap">Sitemap</a>
          </div>
          <a href="#home" className="back-to-top">
            Back to Top <i className="fas fa-arrow-up" />
          </a>
        </div>
      </div>

      <style>{`
        .unique-footer {
          background: #f9fafb;
          border-top: 1px solid #e5e7eb;
          color: #111827;
          font-family: inherit;
        }

        /* ---------- Marquee ---------- */
        .footer-marquee-container {
          overflow: hidden;
          padding: 14px 0;
          background: linear-gradient(90deg, #eef2ff 0%, #f5f3ff 50%, #eef2ff 100%);
          border-bottom: 1px solid #e5e7eb;
          position: relative;
        }
        .footer-marquee-container::before,
        .footer-marquee-container::after {
          content: '';
          position: absolute;
          top: 0; bottom: 0; width: 80px;
          z-index: 2; pointer-events: none;
        }
        .footer-marquee-container::before {
          left: 0;
          background: linear-gradient(90deg, #eef2ff, transparent);
        }
        .footer-marquee-container::after {
          right: 0;
          background: linear-gradient(270deg, #eef2ff, transparent);
        }
        .footer-marquee {
          display: flex;
          width: max-content;
          animation: marquee 40s linear infinite;
        }
        .footer-marquee:hover { animation-play-state: paused; }

        .footer-marquee-group {
          display: flex;
          align-items: center;
          flex-shrink: 0;
        }
        .marquee-item {
          display: inline-flex;
          align-items: center;
          gap: 18px;
          padding: 0 18px;
          font-size: 0.78rem;
          font-weight: 600;
          letter-spacing: 0.16em;
          color: #4338ca;
          white-space: nowrap;
          text-transform: uppercase;
        }
        .marquee-text {
          background: linear-gradient(100deg, #4361ee, #7209b7);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
        }
        .marquee-dot {
          width: 4px; height: 4px;
          border-radius: 50%;
          background: #a5b4fc;
        }
        @keyframes marquee {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }

        /* ---------- Main ---------- */
        .footer-main {
          max-width: 1200px;
          margin: 0 auto;
          padding: 64px 24px 0;
        }
        .footer-container {
          display: grid;
          grid-template-columns: 1.6fr 1fr 1fr 1fr;
          gap: 48px;
          padding-bottom: 48px;
        }

        /* Brand */
        .brand-col { max-width: 360px; }
        .footer-brand {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 16px;
          text-decoration: none;
        }
        .footer-logo-badge {
          width: 42px; height: 42px;
          border-radius: 10px;
          background: #fff;
          border: 1px solid #e5e7eb;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          padding: 5px;
          box-shadow: 0 2px 6px rgba(17, 24, 39, .06);
        }
        .footer-logo-badge img {
          width: 100%; height: 100%;
          object-fit: contain;
        }
        .footer-brand-title {
          font-size: 1.15rem;
          font-weight: 700;
          letter-spacing: -0.02em;
          color: #111827;
        }
        .footer-desc {
          color: #6b7280;
          font-size: 0.88rem;
          line-height: 1.7;
          margin: 0 0 20px;
        }
        .footer-socials {
          display: flex;
          gap: 10px;
        }
        .footer-socials a {
          width: 36px; height: 36px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 8px;
          background: #fff;
          border: 1px solid #e5e7eb;
          color: #4b5563;
          font-size: 0.85rem;
          transition: all 0.2s;
        }
        .footer-socials a:hover {
          background: #4361ee;
          border-color: #4361ee;
          color: #fff;
          transform: translateY(-2px);
        }

        /* Columns */
        .footer-col h4 {
          font-size: 0.82rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.1em;
          color: #111827;
          margin: 0 0 18px;
        }
        .footer-col ul {
          list-style: none;
          padding: 0;
          margin: 0;
        }
        .footer-col ul li { margin-bottom: 12px; }
        .footer-col ul li a {
          color: #6b7280;
          text-decoration: none;
          font-size: 0.88rem;
          transition: color 0.2s;
        }
        .footer-col ul li a:hover { color: #4361ee; }

        /* CTA strip */
        .footer-cta-strip {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 24px;
          flex-wrap: wrap;
          padding: 28px 32px;
          border-radius: 14px;
          background: linear-gradient(100deg, #eef2ff, #f5f3ff);
          border: 1px solid #e0e7ff;
          margin-bottom: 48px;
        }
        .footer-cta-strip h5 {
          margin: 0 0 4px;
          font-size: 1.05rem;
          font-weight: 700;
          color: #111827;
        }
        .footer-cta-strip p {
          margin: 0;
          font-size: 0.88rem;
          color: #6b7280;
        }
        .footer-cta-buttons {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
        }
        .btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 18px;
          font-size: 0.86rem;
          font-weight: 600;
          border-radius: 10px;
          text-decoration: none;
          transition: all 0.2s;
          border: 1px solid transparent;
        }
        .btn-primary {
          background: linear-gradient(100deg, #4361ee, #7209b7);
          color: #fff;
          box-shadow: 0 8px 18px -8px rgba(67, 97, 238, .5);
        }
        .btn-primary:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 24px -8px rgba(114, 9, 183, .5);
        }
        .btn-outline {
          background: #fff;
          color: #111827;
          border-color: #d1d5db;
        }
        .btn-outline:hover {
          background: #f9fafb;
          border-color: #9ca3af;
        }

        /* Bottom */
        .footer-bottom {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
          padding: 24px 0 32px;
          border-top: 1px solid #e5e7eb;
          font-size: 0.82rem;
          color: #6b7280;
        }
        .footer-bottom p { margin: 0; }
        .footer-bottom-links {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }
        .footer-bottom-links a {
          color: #6b7280;
          text-decoration: none;
          transition: color 0.2s;
        }
        .footer-bottom-links a:hover { color: #4361ee; }
        .footer-bottom-links span { color: #d1d5db; }
        .back-to-top {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          color: #4361ee;
          font-weight: 600;
          text-decoration: none;
          transition: gap 0.2s, color 0.2s;
        }
        .back-to-top:hover { gap: 10px; color: #7209b7; }

        /* ---------- Responsive ---------- */
        @media (max-width: 900px) {
          .footer-container {
            grid-template-columns: 1fr 1fr;
            gap: 36px;
          }
          .brand-col { max-width: 100%; grid-column: 1 / -1; }
        }
        @media (max-width: 560px) {
          .footer-container { grid-template-columns: 1fr; gap: 28px; }
          .footer-main { padding: 44px 18px 0; }
          .footer-cta-strip {
            flex-direction: column;
            align-items: flex-start;
            padding: 22px;
          }
          .footer-bottom {
            flex-direction: column;
            align-items: flex-start;
            gap: 12px;
          }
        }
      `}</style>
    </footer>
  )
}