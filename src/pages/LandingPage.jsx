import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'

/* ---------- Reveal-on-scroll ---------- */
function Reveal({ children, delay = 0, as: Tag = 'div' }) {
  const ref = useRef(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true)
          obs.disconnect()
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  return (
    <Tag
      ref={ref}
      style={{
        opacity: shown ? 1 : 0,
        transform: shown ? 'translateY(0)' : 'translateY(20px)',
        transition: `opacity .7s ease ${delay}ms, transform .7s cubic-bezier(.22,1,.36,1) ${delay}ms`,
      }}
    >
      {children}
    </Tag>
  )
}

/* ---------- Animated counter ---------- */
function useCountUp(end, duration = 1600) {
  const [val, setVal] = useState(0)
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        const t0 = performance.now()
        const tick = (now) => {
          const p = Math.min((now - t0) / duration, 1)
          setVal(Math.floor(end * (1 - Math.pow(1 - p, 3))))
          if (p < 1) requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
        obs.disconnect()
      },
      { threshold: 0.4 }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [end, duration])

  return [val, ref]
}

/* ---------- Content ---------- */
const problems = [
  {
    icon: 'fa-graduation-cap',
    title: 'No Verified Alumni Connections',
    text: 'Students lack a direct, authenticated channel to reach graduates from their own institution.',
  },
  {
    icon: 'fa-shield-alt',
    title: 'Fake Referrals & Scams',
    text: 'Open job boards and forums are flooded with fraudulent referral brokers and paid middlemen.',
  },
  {
    icon: 'fa-users-slash',
    title: 'No Trusted Mentorship',
    text: 'Ongoing one-on-one guidance on interviews and portfolio building is almost impossible to find.',
  },
  {
    icon: 'fa-search',
    title: 'Irrelevant Openings',
    text: 'Hiring roles are rarely filtered by a student’s exact skill set, branch, or experience level.',
  },
]

const features = [
  { icon: 'fa-shield-alt', color: '#10b981', bg: '#ecfdf5', title: 'Verified Alumni Network', text: 'Connect with authenticated alumni from your college with total credibility.' },
  { icon: 'fa-handshake', color: '#4361ee', bg: '#eef2ff', title: 'Trusted Referrals', text: 'Apply to real openings with personal pitch notes to employed referrers.' },
  { icon: 'fa-chalkboard-teacher', color: '#7209b7', bg: '#f5f0ff', title: 'Alumni Mentorship', text: 'Learn directly from engineers, managers, and working professionals.' },
  { icon: 'fa-file-alt', color: '#f59e0b', bg: '#fffbeb', title: 'Resume & Portfolio', text: 'Build ATS-ready resumes and share projects directly with mentors.' },
  { icon: 'fa-lock', color: '#06b6d4', bg: '#ecfeff', title: 'Academic Locker', text: 'Securely store and share ID cards, marksheets, and certificates.' },
  { icon: 'fa-university', color: '#ef4444', bg: '#fef2f2', title: 'Admin Verification', text: 'Every alumni account and posting is reviewed by institution admins.' },
]

const trustSignals = [
  { icon: 'fa-user-check', label: 'Identity Verified' },
  { icon: 'fa-building', label: 'Employment Verified' },
  { icon: 'fa-history', label: 'Referral History' },
  { icon: 'fa-comments', label: 'Community Feedback' },
  { icon: 'fa-id-card', label: 'Profile Completeness' },
]

const steps = [
  { icon: 'fa-user-plus', title: 'Sign Up & Verify', text: 'Register with institutional verification.' },
  { icon: 'fa-compass', title: 'Explore Openings', text: 'Browse verified jobs and mentorship resources.' },
  { icon: 'fa-handshake', title: 'Connect & Refer', text: 'Request direct referrals from alumni.' },
  { icon: 'fa-book-open', title: 'Build Resources', text: 'Create ATS resumes and store credentials safely.' },
  { icon: 'fa-rocket', title: 'Grow Your Career', text: 'Interview with confidence and land the role.' },
]

export default function LandingPage() {
  const { user } = useAuth()
  const [alumniCount, alumniRef] = useCountUp(2400)
  const [jobsCount, jobsRef] = useCountUp(850)
  const [trustScore, trustRef] = useCountUp(96)

  return (
    <div className="landing-page">
      <Navbar />

      {/* ================= HERO ================= */}
      <section id="home" className="hero">
        <div className="hero-blob hero-blob-1" />
        <div className="hero-blob hero-blob-2" />
        <div className="hero-grid-overlay" />

        <div className="hero-inner">
          <Reveal>
            <div className="hero-pill">
              <span className="pill-dot" />
              <span>Trusted by students &amp; verified alumni</span>
            </div>
          </Reveal>

          <Reveal delay={80}>
            <h1 className="hero-title">
              Connect. Network.{' '}
              <span className="gradient-text">Succeed.</span>
            </h1>
          </Reveal>

          <Reveal delay={150}>
            <p className="hero-description">
              The trusted campus-to-career network that connects ambitious students
              with verified alumni for mentorship, ATS-optimized resumes, and{' '}
              <strong>real company referrals</strong> — backed by a transparent trust score.
            </p>
          </Reveal>

          <Reveal delay={230}>
            <div className="hero-buttons">
              {!user ? (
                <>
                  <Link to="/register" className="btn btn-primary">
                    <i className="fas fa-arrow-right" /> Get Started Free
                  </Link>
                  <Link to="/login" className="btn btn-outline">
                    Sign In
                  </Link>
                </>
              ) : (
                <Link to="/dashboard" className="btn btn-primary">
                  <i className="fas fa-th-large" /> Go to Dashboard
                </Link>
              )}
            </div>
          </Reveal>

          <Reveal delay={330}>
            <div className="hero-stats">
              <div ref={alumniRef} className="hero-stat">
                <div className="hero-stat-value">{alumniCount.toLocaleString()}+</div>
                <div className="hero-stat-label">Verified Alumni</div>
              </div>
              <div className="hero-stat-divider" />
              <div ref={jobsRef} className="hero-stat">
                <div className="hero-stat-value">{jobsCount}+</div>
                <div className="hero-stat-label">Live Referrals</div>
              </div>
              <div className="hero-stat-divider" />
              <div ref={trustRef} className="hero-stat">
                <div className="hero-stat-value">
                  {trustScore}<span className="hero-stat-suffix">%</span>
                </div>
                <div className="hero-stat-label">Avg. Trust Score</div>
              </div>
            </div>
          </Reveal>

          <Reveal delay={420}>
            <p className="hero-tagline">
              <i className="fas fa-lock" /> Institutional verification · Zero spam · No referral fees
            </p>
          </Reveal>
        </div>
      </section>

      {/* ================= PROBLEM ================= */}
      <section id="problem" className="section">
        <div className="section-inner">
          <Reveal>
            <div className="section-head">
              <span className="badge badge-red">
                <i className="fas fa-exclamation-triangle" /> The Problem
              </span>
              <h2>Bridging the gap between campus and career</h2>
              <p>
                Traditional placement cells and open social networks leave students
                facing four critical gaps:
              </p>
            </div>
          </Reveal>

          <div className="grid grid-4">
            {problems.map((p, i) => (
              <Reveal key={p.title} delay={i * 70}>
                <article className="card problem-card">
                  <div className="icon-tile icon-red">
                    <i className={`fas ${p.icon}`} />
                  </div>
                  <h3>{p.title}</h3>
                  <p>{p.text}</p>
                </article>
              </Reveal>
            ))}
          </div>

          <Reveal delay={180}>
            <div className="insight-bar">
              <i className="fas fa-bullseye insight-icon" />
              <span>
                Students need a <strong>trusted, verified platform</strong> to
                reach alumni and real opportunities.
              </span>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ================= FEATURES + TRUST ================= */}
      <section id="features" className="section section-alt">
        <div className="section-inner">
          <Reveal>
            <div className="section-head">
              <span className="badge badge-blue">
                <i className="fas fa-star" /> Core Features
              </span>
              <h2>Capabilities built on real trust</h2>
              <p>An intelligent ecosystem designed to build authentic career pathways.</p>
            </div>
          </Reveal>

          <Reveal delay={80}>
            <div className="trust-banner">
              <div className="trust-head">
                <div>
                  <h3>Smart Referral Trust Score™</h3>
                  <p>Credibility evaluated through five authenticated signals.</p>
                </div>
                <span className="trust-badge">
                  <i className="fas fa-shield-alt" /> Live
                </span>
              </div>
              <div className="trust-signals">
                {trustSignals.map((s) => (
                  <div key={s.label} className="trust-signal">
                    <i className={`fas ${s.icon}`} />
                    <span>{s.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>

          <div className="grid grid-3">
            {features.map((f, i) => (
              <Reveal key={f.title} delay={i * 60}>
                <article className="card feature-card">
                  <div className="icon-tile" style={{ background: f.bg, color: f.color }}>
                    <i className={`fas ${f.icon}`} />
                  </div>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ================= HOW IT WORKS ================= */}
      <section id="how-it-works" className="section">
        <div className="section-inner">
          <Reveal>
            <div className="section-head">
              <span className="badge badge-purple">
                <i className="fas fa-route" /> How It Works
              </span>
              <h2>From sign-up to offer letter</h2>
              <p>A simple journey. A stronger career path.</p>
            </div>
          </Reveal>

          <div className="steps-row">
            {steps.map((s, i) => (
              <Reveal key={s.title} delay={i * 70}>
                <article className="step-card">
                  {i < steps.length - 1 && <span className="step-connector" aria-hidden="true" />}
                  <div className="step-number">{String(i + 1).padStart(2, '0')}</div>
                  <i className={`fas ${s.icon} step-icon`} />
                  <h4>{s.title}</h4>
                  <p>{s.text}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <Footer />

      {/* ================= Scoped styles ================= */}
      <style>{`
        /* ================= BASE / RESET ================= */
        .landing-page {
          background: #ffffff;
          color: #111827;
          overflow-x: hidden;
          font-family: inherit;
          -webkit-text-size-adjust: 100%;
          text-size-adjust: 100%;
          width: 100%;
          max-width: 100vw;
        }
        .landing-page *,
        .landing-page *::before,
        .landing-page *::after {
          box-sizing: border-box;
        }
        .landing-page img,
        .landing-page svg,
        .landing-page video {
          max-width: 100%;
          height: auto;
          display: block;
        }

        /* ================= HERO ================= */
        .hero {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 92vh;
          min-height: 92dvh;
          /* INCREASED TOP PADDING TO CLEAR FIXED NAVBAR */
          padding: 180px 20px 96px;
          overflow: hidden;
          background:
            radial-gradient(900px 500px at 15% 0%, #eef2ff 0%, transparent 60%),
            radial-gradient(700px 500px at 85% 20%, #faf5ff 0%, transparent 55%),
            #ffffff;
        }
        .hero-blob {
          position: absolute;
          border-radius: 50%;
          filter: blur(100px);
          pointer-events: none;
          opacity: .5;
        }
        .hero-blob-1 {
          width: 460px; height: 460px; top: -120px; left: 6%;
          background: radial-gradient(circle, #c7d2fe 0%, transparent 70%);
        }
        .hero-blob-2 {
          width: 400px; height: 400px; bottom: -100px; right: 4%;
          background: radial-gradient(circle, #e9d5ff 0%, transparent 70%);
        }
        .hero-grid-overlay {
          position: absolute; inset: 0; pointer-events: none;
          background-image:
            linear-gradient(to right, rgba(17,24,39,.035) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(17,24,39,.035) 1px, transparent 1px);
          background-size: 56px 56px;
          mask-image: radial-gradient(ellipse 70% 60% at 50% 40%, #000 40%, transparent 100%);
          -webkit-mask-image: radial-gradient(ellipse 70% 60% at 50% 40%, #000 40%, transparent 100%);
        }
        .hero-inner {
          position: relative; z-index: 2;
          max-width: 880px; width: 100%;
          text-align: center;
          display: flex; flex-direction: column; align-items: center;
          min-width: 0;
        }

        /* --- Hero Pill --- */
        .hero-pill {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 7px 16px;
          border-radius: 999px;
          font-size: clamp(.7rem, 1.6vw, .8rem);
          font-weight: 600;
          letter-spacing: .01em;
          background: #ffffff;
          color: #3730a3;
          border: 1px solid #e0e7ff;
          box-shadow: 0 4px 14px -6px rgba(67,97,238,.25);
          margin-bottom: 22px;
          max-width: 100%;
          text-align: left;
          line-height: 1.4;
          flex-wrap: wrap;
          justify-content: center;
          position: relative;
          z-index: 10;
        }
        .pill-dot {
          width: 6px; height: 6px; border-radius: 50%;
          background: #10b981;
          box-shadow: 0 0 0 3px rgba(16,185,129,.15);
          flex-shrink: 0;
        }

        /* --- Hero Title --- */
        .hero-title {
          font-size: clamp(2rem, 7vw, 4.4rem);
          font-weight: 800;
          line-height: 1.08;
          letter-spacing: -.035em;
          color: #0f172a;
          margin: 0 0 22px;
          word-break: break-word;
          overflow-wrap: anywhere;
          max-width: 100%;
        }
        .gradient-text {
          background: linear-gradient(100deg, #4361ee 0%, #7209b7 55%, #b5179e 100%);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          display: inline;
        }

        /* --- Hero Description --- */
        .hero-description {
          font-size: clamp(.92rem, 1.7vw, 1.14rem);
          color: #4b5563;
          max-width: 620px;
          line-height: 1.7;
          margin: 0 0 34px;
          padding: 0 4px;
          overflow-wrap: break-word;
        }
        .hero-description strong { color: #0f172a; font-weight: 650; }

        /* --- Buttons --- */
        .hero-buttons {
          display: flex;
          gap: 12px;
          flex-wrap: wrap;
          justify-content: center;
          width: 100%;
        }
        .btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 13px 24px;
          font-weight: 600;
          font-size: clamp(.85rem, 1.4vw, .95rem);
          border-radius: 11px;
          text-decoration: none;
          transition: all .25s cubic-bezier(.4,0,.2,1);
          border: 1px solid transparent;
          min-height: 48px;
          white-space: nowrap;
          font-family: inherit;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
        }
        .btn:focus-visible {
          outline: 3px solid rgba(67,97,238,.35);
          outline-offset: 2px;
        }
        .btn-primary {
          background: linear-gradient(100deg, #4361ee, #7209b7);
          color: #fff;
          box-shadow: 0 14px 30px -12px rgba(67,97,238,.65);
        }
        .btn-primary:hover {
          transform: translateY(-2px);
          box-shadow: 0 20px 40px -12px rgba(114,9,183,.55);
        }
        .btn-outline {
          background: #ffffff;
          color: #0f172a;
          border-color: #d1d5db;
        }
        .btn-outline:hover {
          background: #f9fafb;
          border-color: #9ca3af;
        }

        /* --- Stats Strip --- */
        .hero-stats {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: clamp(16px, 4vw, 40px);
          margin-top: clamp(40px, 6vw, 64px);
          padding: clamp(18px, 3vw, 26px) clamp(20px, 4vw, 44px);
          border-radius: 18px;
          background: rgba(255,255,255,.7);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          border: 1px solid #e5e7eb;
          box-shadow: 0 20px 50px -28px rgba(15,23,42,.25);
          max-width: 100%;
          width: 100%;
        }
        .hero-stat { text-align: center; min-width: 0; flex: 1; }
        .hero-stat-value {
          font-size: clamp(1.5rem, 4vw, 1.85rem);
          font-weight: 800;
          color: #0f172a;
          letter-spacing: -.03em;
          font-variant-numeric: tabular-nums;
          line-height: 1.1;
        }
        .hero-stat-suffix { font-size: .85em; color: #4361ee; margin-left: 1px; }
        .hero-stat-label {
          font-size: clamp(.66rem, 1.4vw, .72rem);
          color: #6b7280;
          text-transform: uppercase;
          letter-spacing: .1em;
          margin-top: 4px;
          font-weight: 600;
        }
        .hero-stat-divider {
          width: 1px;
          height: 42px;
          background: #e5e7eb;
          flex-shrink: 0;
        }

        .hero-tagline {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          margin-top: 28px;
          font-size: clamp(.74rem, 1.4vw, .82rem);
          color: #6b7280;
          flex-wrap: wrap;
          text-align: center;
          padding: 0 4px;
        }
        .hero-tagline i { color: #10b981; font-size: .75rem; }

        /* ================= SECTIONS ================= */
        .section { padding: clamp(56px, 8vw, 96px) clamp(16px, 4vw, 20px); background: #ffffff; }
        .section-alt {
          background: #f9fafb;
          border-top: 1px solid #f3f4f6;
          border-bottom: 1px solid #f3f4f6;
        }
        .section-inner { max-width: 1180px; margin: 0 auto; width: 100%; min-width: 0; }
        .section-head {
          text-align: center;
          max-width: 680px;
          margin: 0 auto clamp(36px, 5vw, 56px);
          padding: 0 4px;
        }
        .section-head h2 {
          font-size: clamp(1.45rem, 4.2vw, 2.35rem);
          font-weight: 800;
          letter-spacing: -.025em;
          margin: 16px 0 14px;
          color: #0f172a;
          line-height: 1.2;
          overflow-wrap: break-word;
        }
        .section-head p {
          color: #6b7280;
          line-height: 1.65;
          font-size: clamp(.92rem, 1.5vw, 1rem);
          margin: 0;
        }

        /* --- Badges --- */
        .badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 14px;
          border-radius: 999px;
          font-size: clamp(.66rem, 1.3vw, .72rem);
          font-weight: 700;
          letter-spacing: .08em;
          text-transform: uppercase;
          max-width: 100%;
        }
        .badge-red    { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; }
        .badge-blue   { background: #eef2ff; color: #3730a3; border: 1px solid #c7d2fe; }
        .badge-purple { background: #faf5ff; color: #6b21a8; border: 1px solid #e9d5ff; }

        /* ================= GRIDS ================= */
        .grid { display: grid; gap: clamp(14px, 2vw, 20px); }
        .grid-4 { grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
        .grid-3 { grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); }

        /* ================= CARDS ================= */
        .card {
          padding: clamp(20px, 3vw, 28px);
          border-radius: 16px;
          background: #ffffff;
          border: 1px solid #e5e7eb;
          box-shadow: 0 1px 2px rgba(15,23,42,.04);
          transition: transform .3s cubic-bezier(.4,0,.2,1),
                      box-shadow .3s, border-color .3s;
          height: 100%;
          min-width: 0;
          display: flex;
          flex-direction: column;
        }
        .card:hover {
          transform: translateY(-4px);
          box-shadow: 0 20px 40px -20px rgba(15,23,42,.22);
          border-color: #c7d2fe;
        }
        .card h3 {
          font-size: clamp(.98rem, 1.8vw, 1.04rem);
          font-weight: 650;
          margin: 0 0 8px;
          color: #0f172a;
          letter-spacing: -.01em;
          word-break: break-word;
          overflow-wrap: anywhere;
        }
        .card p {
          color: #6b7280;
          font-size: clamp(.86rem, 1.4vw, .9rem);
          line-height: 1.6;
          margin: 0;
          overflow-wrap: break-word;
        }
        .problem-card:hover { border-color: #fecaca; }

        .icon-tile {
          width: 46px; height: 46px;
          border-radius: 12px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 1.05rem;
          margin-bottom: 18px;
          flex-shrink: 0;
        }
        .icon-red { background: #fef2f2; color: #dc2626; }

        /* --- Insight Bar --- */
        .insight-bar {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          margin-top: clamp(32px, 5vw, 44px);
          padding: clamp(16px, 2.5vw, 20px) clamp(18px, 3vw, 28px);
          text-align: center;
          background: #eef2ff;
          border: 1px solid #c7d2fe;
          border-radius: 14px;
          color: #1e1b4b;
          font-size: clamp(.86rem, 1.4vw, .95rem);
          font-weight: 500;
          line-height: 1.5;
          flex-wrap: wrap;
        }
        .insight-icon { color: #4361ee; flex-shrink: 0; font-size: 1rem; }

        /* ================= TRUST BANNER ================= */
        .trust-banner {
          position: relative;
          overflow: hidden;
          border-radius: clamp(16px, 2.5vw, 22px);
          padding: clamp(24px, 4vw, 40px) clamp(18px, 3vw, 36px);
          margin-bottom: clamp(32px, 5vw, 48px);
          background: linear-gradient(135deg, #1e1b4b 0%, #3a0ca3 50%, #7209b7 100%);
          box-shadow: 0 28px 60px -28px rgba(58,12,163,.6);
        }
        .trust-banner::before {
          content: '';
          position: absolute;
          inset: 0;
          background:
            radial-gradient(circle at 85% -10%, rgba(255,255,255,.22), transparent 45%),
            radial-gradient(circle at 10% 120%, rgba(181,23,158,.3), transparent 40%);
          pointer-events: none;
        }
        .trust-head {
          position: relative;
          z-index: 1;
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 20px;
          margin-bottom: clamp(20px, 3vw, 30px);
          flex-wrap: wrap;
        }
        .trust-head h3 {
          font-size: clamp(1.05rem, 2.6vw, 1.5rem);
          font-weight: 800;
          color: #ffffff;
          margin: 0 0 6px;
          letter-spacing: -.02em;
          overflow-wrap: break-word;
        }
        .trust-head p {
          color: rgba(255,255,255,.8);
          font-size: clamp(.84rem, 1.4vw, .92rem);
          margin: 0;
          line-height: 1.5;
        }
        .trust-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 14px;
          border-radius: 999px;
          background: rgba(16,185,129,.18);
          border: 1px solid rgba(16,185,129,.4);
          color: #6ee7b7;
          font-size: clamp(.68rem, 1.3vw, .76rem);
          font-weight: 700;
          letter-spacing: .06em;
          text-transform: uppercase;
          flex-shrink: 0;
        }
        .trust-signals {
          position: relative;
          z-index: 1;
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
          gap: clamp(10px, 1.5vw, 14px);
        }
        .trust-signal {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 10px;
          padding: clamp(14px, 2.5vw, 20px) clamp(10px, 1.5vw, 14px);
          border-radius: 14px;
          text-align: center;
          background: rgba(255,255,255,.1);
          border: 1px solid rgba(255,255,255,.16);
          color: #ffffff;
          font-size: clamp(.72rem, 1.3vw, .82rem);
          font-weight: 600;
          transition: background .25s, transform .25s;
          overflow-wrap: break-word;
          min-width: 0;
        }
        .trust-signal:hover {
          background: rgba(255,255,255,.2);
          transform: translateY(-3px);
        }
        .trust-signal i { font-size: 1.05rem; opacity: .95; }

        /* ================= STEPS ================= */
        .steps-row {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
          gap: clamp(12px, 2vw, 18px);
        }
        .step-card {
          position: relative;
          padding: clamp(24px, 4vw, 32px) clamp(16px, 2.5vw, 22px) clamp(20px, 3vw, 26px);
          text-align: center;
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 16px;
          box-shadow: 0 1px 2px rgba(15,23,42,.04);
          transition: transform .3s cubic-bezier(.4,0,.2,1),
                      box-shadow .3s, border-color .3s;
          height: 100%;
          min-width: 0;
          display: flex;
          flex-direction: column;
          align-items: center;
        }
        .step-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 20px 40px -20px rgba(15,23,42,.22);
          border-color: #e9d5ff;
        }
        .step-connector {
          position: absolute;
          top: 50%;
          right: -14px;
          width: 10px;
          height: 1px;
          background: #e5e7eb;
          display: none;
        }
        @media (min-width: 960px) {
          .step-connector { display: block; }
        }
        .step-number {
          width: 38px; height: 38px;
          border-radius: 50%;
          margin: 0 auto 16px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 800;
          font-size: clamp(.74rem, 1.3vw, .82rem);
          color: #ffffff;
          background: linear-gradient(135deg, #4361ee, #7209b7);
          box-shadow: 0 8px 18px -8px rgba(67,97,238,.7);
          font-variant-numeric: tabular-nums;
          letter-spacing: .02em;
          flex-shrink: 0;
        }
        .step-icon {
          color: #4361ee;
          font-size: 1.15rem;
          margin-bottom: 12px;
          display: block;
        }
        .step-card h4 {
          font-size: clamp(.9rem, 1.5vw, .98rem);
          font-weight: 650;
          margin: 0 0 8px;
          color: #0f172a;
          overflow-wrap: break-word;
        }
        .step-card p {
          font-size: clamp(.78rem, 1.3vw, .85rem);
          color: #6b7280;
          line-height: 1.55;
          margin: 0;
          overflow-wrap: break-word;
        }

        /* ================= RESPONSIVE BREAKPOINTS ================= */

        /* --- Large desktop (>= 1400px) --- */
        @media (min-width: 1400px) {
          .hero-title { font-size: 4.8rem; }
          .section-inner { max-width: 1280px; }
        }

        /* --- Tablet landscape (<= 1024px) --- */
        @media (max-width: 1024px) {
          .grid-4 { grid-template-columns: repeat(2, 1fr); }
          .grid-3 { grid-template-columns: repeat(2, 1fr); }
          .steps-row { grid-template-columns: repeat(3, 1fr); }
        }

        /* --- Tablet portrait (<= 900px) --- */
        @media (max-width: 900px) {
          .steps-row { grid-template-columns: repeat(2, 1fr); }
        }

        /* --- Phone (<= 720px) --- */
        @media (max-width: 720px) {
          .hero {
            min-height: auto;
            /* FIXED: Increased top padding to clear mobile Navbar */
            padding: 160px 18px 72px;
          }
          .hero-stats {
            flex-direction: column;
            gap: 18px;
            padding: 22px 20px;
            width: 100%;
            max-width: 380px;
            margin-top: 44px;
          }
          .hero-stat { width: 100%; }
          .hero-stat-divider { width: 60%; height: 1px; }
          .hero-buttons {
            flex-direction: column;
            align-items: stretch;
            max-width: 340px;
            margin: 0 auto;
          }
          .hero-buttons .btn { width: 100%; }
          .hero-title { margin-bottom: 18px; }
          .hero-description { margin-bottom: 28px; }

          .grid-4, .grid-3 { grid-template-columns: 1fr; }
          .steps-row { grid-template-columns: 1fr; }

          .trust-head {
            flex-direction: column;
            align-items: flex-start;
            gap: 14px;
          }
          .trust-signals { grid-template-columns: repeat(2, 1fr); }
          .step-connector { display: none !important; }
        }

        /* --- Small phone (<= 480px) --- */
        @media (max-width: 480px) {
          .hero { 
            padding: 150px 14px 60px; 
          }
          .hero-pill {
            font-size: .68rem;
            padding: 6px 12px;
            text-align: center;
          }
          .hero-stats { padding: 18px 14px; gap: 14px; }
          .section { padding: 56px 14px; }

          .card { padding: 20px; border-radius: 14px; }
          .trust-banner { padding: 22px 16px; }
          .trust-signals { grid-template-columns: 1fr; }
          .insight-bar { font-size: .82rem; padding: 14px 16px; }
          .step-card { padding: 24px 16px 20px; }
          .btn { padding: 12px 20px; font-size: .88rem; }
        }

        /* --- Ultra-small phone (<= 360px) --- */
        @media (max-width: 360px) {
          .hero { 
            padding: 140px 12px 52px; 
          }
          .hero-title { font-size: 1.85rem; letter-spacing: -.02em; }
          .hero-description { font-size: .88rem; }
          .hero-stats { padding: 16px 12px; }
          .hero-stat-value { font-size: 1.4rem; }
          .hero-stat-label { font-size: .62rem; letter-spacing: .06em; }
          .section { padding: 48px 12px; }
          .section-head h2 { font-size: 1.3rem; }
          .card { padding: 16px; }
          .badge { font-size: .62rem; padding: 5px 10px; }
          .btn { font-size: .82rem; padding: 11px 16px; min-height: 44px; }
          .trust-signal { padding: 12px 8px; font-size: .72rem; }
        }

        /* --- Landscape phone (short height) --- */
        @media (max-height: 500px) and (orientation: landscape) {
          .hero {
            min-height: auto;
            padding: 100px 16px 50px;
          }
          .hero-stats {
            flex-direction: row;
            flex-wrap: wrap;
            gap: 14px;
            padding: 16px 20px;
            margin-top: 32px;
            max-width: 100%;
          }
          .hero-stat { flex: 1 1 100px; }
          .hero-stat-divider { display: none; }
        }

        /* --- Accessibility: reduced motion --- */
        @media (prefers-reduced-motion: reduce) {
          .landing-page *,
          .landing-page *::before,
          .landing-page *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
            scroll-behavior: auto !important;
          }
          .btn:hover,
          .card:hover,
          .step-card:hover,
          .trust-signal:hover {
            transform: none !important;
          }
        }

        /* --- High contrast / forced colors --- */
        @media (forced-colors: active) {
          .btn-primary { border: 2px solid ButtonText; }
          .card, .step-card, .trust-signal { border: 1px solid CanvasText; }
        }

        /* --- Print --- */
        @media print {
          .hero-blob, .hero-grid-overlay, .hero-buttons { display: none; }
          .hero { min-height: auto; padding: 20px; }
          .section { padding: 24px 0; }
          .card, .step-card, .trust-banner { box-shadow: none; }
        }
      `}</style>
    </div>
  )
}