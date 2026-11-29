import React, { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import Navbar from '../components/Navbar'
// Removed Footer import
import toast from 'react-hot-toast'

export default function ViewProfile() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [profileData, setProfileData] = useState(null)
  const [jobs, setJobs] = useState([])
  const [connectionStatus, setConnectionStatus] = useState(null)
  const [loading, setLoading] = useState(true)

  const isMockAdmin = user?.id === 'admin-master-id' || String(user?.id || '').includes('admin')

  useEffect(() => {
    fetchProfileAndJobs()
  }, [id, user])

  const fetchProfileAndJobs = async () => {
    setLoading(true)
    try {
      const { data: pData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', id)
        .maybeSingle()

      if (pData) {
        setProfileData(pData)

        if (pData.role === 'alumni') {
          const { data: jData } = await supabase
            .from('job_postings')
            .select('*')
            .eq('alumni_id', id)
            .eq('is_verified', true)

          if (jData) setJobs(jData)
        }
      }

      if (user && user.id && user.id !== id && !isMockAdmin) {
        try {
          const { data: conn } = await supabase
            .from('friend_requests')
            .select('*')
            .or(`and(sender_id.eq.${user.id},receiver_id.eq.${id}),and(sender_id.eq.${id},receiver_id.eq.${user.id})`)
            .maybeSingle()

          if (conn) setConnectionStatus(conn.status)
        } catch (connErr) {
          console.warn('Could not check connection status:', connErr)
        }
      }
    } catch (err) {
      console.error('Error viewing profile:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleConnect = async () => {
    if (!user) {
      toast.error('Please login first.')
      navigate('/login')
      return
    }

    if (isMockAdmin) {
      toast.error('Admin accounts cannot send connection requests.')
      return
    }

    try {
      const { error } = await supabase.from('friend_requests').insert({
        sender_id: user.id,
        receiver_id: id,
        status: 'pending'
      })

      if (error) throw error
      toast.success('Connection request sent to alumni mentor!')
      setConnectionStatus('pending')
    } catch (err) {
      toast.error(err.message || 'Could not send request.')
    }
  }

  if (loading) {
    return (
      <div className="viewprofile-wrapper">
        <Navbar />
        <div className="vp-loading">
          <i className="fas fa-spinner fa-spin"></i>
          <p>Loading institutional profile...</p>
        </div>
      </div>
    )
  }

  if (!profileData) {
    return (
      <div className="viewprofile-wrapper">
        <Navbar />
        <div className="vp-empty">
          <div className="vp-empty-card">
            <i className="fas fa-user-slash"></i>
            <h3>Profile Not Found</h3>
            <p>The requested member profile could not be located or may have been removed.</p>
            <button onClick={() => navigate(-1)} className="btn btn-primary">
              <i className="fas fa-arrow-left"></i> Go Back
            </button>
          </div>
        </div>
      </div>
    )
  }

  const initial = (profileData.first_name || 'U').charAt(0).toUpperCase()
  const isAlumni = profileData.role === 'alumni'

  const skillsList = typeof profileData.skills === 'string'
    ? profileData.skills.split(',').map(s => s.trim()).filter(Boolean)
    : Array.isArray(profileData.skills) ? profileData.skills : []

  return (
    <div className="viewprofile-wrapper">
      <Navbar />

      <main className="vp-main">
        {/* Top Navigation */}
        <div className="vp-topnav">
          <button onClick={() => navigate(-1)} className="vp-back-btn">
            <i className="fas fa-arrow-left"></i> Back
          </button>
          <span className={`vp-role-badge ${isAlumni ? 'alumni' : 'student'}`}>
            <i className={isAlumni ? 'fas fa-user-tie' : 'fas fa-user-graduate'}></i>
            {isAlumni ? 'Alumni Mentor' : 'Student Member'}
          </span>
        </div>

        {/* Master Profile Card */}
        <div className="vp-card">
          {/* White Banner with Blue Corner Gradient */}
          <div className="vp-banner">
            <div className="vp-banner-tag">
              <i className="fas fa-shield-alt"></i> Verified ReferralBridge Member
            </div>
          </div>

          {/* Identity */}
          <div className="vp-identity">
            <div className="vp-avatar">
              {profileData.avatar_url ? (
                <img src={profileData.avatar_url} alt={profileData.first_name} />
              ) : initial}
            </div>

            <div className="vp-identity-main">
              <div className="vp-identity-text">
                <div className="vp-name-row">
                  <h1>{profileData.first_name} {profileData.last_name || ''}</h1>
                  {profileData.is_verified && (
                    <span className="vp-verified-badge" title="Verified Institutional Profile">
                      <i className="fas fa-check-circle"></i>
                    </span>
                  )}
                </div>

                <div className="vp-headline">
                  {profileData.headline || (isAlumni ? `${profileData.company || 'Industry'} Mentor` : 'Student')}
                </div>

                <div className="vp-meta">
                  {profileData.company && <span><i className="fas fa-building"></i> {profileData.company}</span>}
                  {profileData.college_name && <span><i className="fas fa-university"></i> {profileData.college_name}</span>}
                  {profileData.graduation_year && <span><i className="fas fa-graduation-cap"></i> Class of {profileData.graduation_year}</span>}
                  {profileData.username && <span className="vp-handle"><i className="fas fa-at"></i> {profileData.username}</span>}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="vp-actions">
                {user?.id === id ? (
                  <span className="vp-action-badge blue"><i className="fas fa-user-circle"></i> Your Profile</span>
                ) : isMockAdmin ? (
                  <span className="vp-action-badge purple"><i className="fas fa-shield-alt"></i> Admin View</span>
                ) : connectionStatus === 'accepted' ? (
                  <Link to="/dashboard" className="btn btn-success"><i className="fas fa-comments"></i> Chat</Link>
                ) : connectionStatus === 'pending' ? (
                  <button className="btn btn-secondary" disabled><i className="fas fa-clock"></i> Pending</button>
                ) : (
                  <button onClick={handleConnect} className="btn btn-primary"><i className="fas fa-user-plus"></i> Connect</button>
                )}
              </div>
            </div>
          </div>

          {/* Body Grid */}
          <div className="vp-grid">
            
            {/* Left Column */}
            <div className="vp-col-main">
              
              <div className="vp-section">
                <h3><i className="fas fa-info-circle"></i> About</h3>
                <p className="vp-about">
                  {profileData.about || 'No detailed biography provided by this member yet.'}
                </p>
              </div>

              <div className="vp-section">
                <h3><i className="fas fa-tools"></i> Skills & Expertise</h3>
                <div className="vp-skills">
                  {skillsList.length > 0 ? (
                    skillsList.map((s, i) => (
                      <span key={i} className="vp-skill">
                        <i className="fas fa-check"></i> {String(s).trim()}
                      </span>
                    ))
                  ) : (
                    <p className="vp-empty-text">No technical skills listed.</p>
                  )}
                </div>
              </div>

              {isAlumni && (
                <div className="vp-section">
                  <h3><i className="fas fa-briefcase"></i> Active Referral Opportunities ({jobs.length})</h3>
                  {jobs.length === 0 ? (
                    <p className="vp-empty-text">No active job referrals published by this mentor yet.</p>
                  ) : (
                    <div className="vp-jobs">
                      {jobs.map((job) => (
                        <div key={job.id} className="vp-job-card">
                          <div className="vp-job-head">
                            <div>
                              <div className="vp-job-company">{job.company_name}</div>
                              <h4>{job.job_title}</h4>
                            </div>
                            <span className="vp-job-type">{job.job_type || 'Full-time'}</span>
                          </div>
                          <div className="vp-job-meta">
                            <span><i className="fas fa-map-marker-alt"></i> {job.location || 'Remote'}</span>
                            <span><i className="fas fa-clock"></i> Recently posted</span>
                          </div>
                          <p className="vp-job-desc">{job.job_description}</p>
                          <Link to="/dashboard" className="btn btn-primary btn-sm">
                            <i className="fas fa-paper-plane"></i> Request Referral
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

            </div>

            {/* Right Column */}
            <div className="vp-col-side">
              <div className="vp-section">
                <h3><i className="fas fa-id-card"></i> Institutional Info</h3>
                <div className="vp-info-list">
                  <div className="vp-info-row">
                    <span>Platform Role</span>
                    <strong style={{ textTransform: 'capitalize' }}>{profileData.role || 'Member'}</strong>
                  </div>
                  <div className="vp-info-row">
                    <span>Affiliated College</span>
                    <strong>{profileData.college_name || 'Partner Institution'}</strong>
                  </div>
                  <div className="vp-info-row">
                    <span>Graduation Year</span>
                    <strong>{profileData.graduation_year || 'Not specified'}</strong>
                  </div>
                  <div className="vp-info-row">
                    <span>Verification</span>
                    <strong style={{ color: profileData.is_verified ? '#10b981' : '#f59e0b' }}>
                      <i className={`fas fa-${profileData.is_verified ? 'check-circle' : 'hourglass-half'}`}></i>{' '}
                      {profileData.is_verified ? 'Verified' : 'Pending'}
                    </strong>
                  </div>
                  <div className="vp-info-row">
                    <span>Member Since</span>
                    <strong>{profileData.created_at ? new Date(profileData.created_at).toLocaleDateString() : 'Active Member'}</strong>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </main>

      <style>{`
        .viewprofile-wrapper {
          min-height: 100vh;
          background: #f8fafc;
          display: flex;
          flex-direction: column;
          font-family: inherit;
          /* Padding added to push content below the fixed transparent navbar */
          padding-top: 110px; 
        }

        .vp-main {
          flex: 1;
          max-width: 1080px;
          width: 100%;
          margin: 0 auto 40px;
          padding: 0 24px;
        }

        .vp-topnav {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 24px;
        }
        .vp-back-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 9px 16px;
          background: #fff;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          font-size: 0.88rem;
          font-weight: 600;
          color: #475569;
          cursor: pointer;
          transition: all 0.2s;
        }
        .vp-back-btn:hover { background: #f8fafc; border-color: #cbd5e1; color: #0f172a; }

        .vp-role-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          border-radius: 999px;
          font-size: 0.82rem;
          font-weight: 700;
          letter-spacing: 0.02em;
        }
        .vp-role-badge.alumni { background: #e0e7ff; color: #4338ca; }
        .vp-role-badge.student { background: #dcfce7; color: #15803d; }

        /* Master Card */
        .vp-card {
          background: #fff;
          border-radius: 24px;
          border: 1px solid #e2e8f0;
          box-shadow: 0 10px 40px -10px rgba(15,23,42,0.08);
          overflow: hidden;
        }

        /* White Banner with Blue Corner Gradient */
        .vp-banner {
          height: 140px;
          position: relative;
          background: #ffffff;
          background-image: radial-gradient(circle at 100% 0%, #eff6ff 0%, transparent 60%);
          border-bottom: 1px solid #f1f5f9;
        }
        
        .vp-banner-tag {
          position: absolute;
          top: 24px; right: 32px;
          background: #eff6ff;
          border: 1px solid #bfdbfe;
          color: #4361ee;
          padding: 6px 14px;
          border-radius: 999px;
          font-size: 0.78rem;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          z-index: 2;
        }

        /* Identity */
        .vp-identity {
          padding: 0 40px;
          margin-top: -50px;
          position: relative;
          display: flex;
          gap: 24px;
          align-items: flex-end;
          z-index: 3;
        }
        .vp-avatar {
          width: 120px;
          height: 120px;
          border-radius: 50%;
          background: #eef2ff;
          color: #4361ee;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 2.8rem;
          font-weight: 800;
          border: 6px solid #fff;
          box-shadow: 0 8px 20px rgba(15,23,42,0.08);
          flex-shrink: 0;
          overflow: hidden;
        }
        .vp-avatar img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }

        .vp-identity-main {
          flex: 1;
          padding-bottom: 8px;
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          gap: 20px;
          flex-wrap: wrap;
        }

        .vp-name-row {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 4px;
        }
        .vp-name-row h1 {
          font-size: 1.9rem;
          font-weight: 800;
          color: #0f172a;
          margin: 0;
          letter-spacing: -0.025em;
        }
        .vp-verified-badge {
          color: #0284c7;
          font-size: 1.25rem;
        }

        .vp-headline {
          font-size: 1.05rem;
          color: #475569;
          font-weight: 500;
          margin-bottom: 12px;
        }

        .vp-meta {
          display: flex;
          flex-wrap: wrap;
          gap: 14px;
          font-size: 0.85rem;
          color: #64748b;
        }
        .vp-meta span {
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        .vp-meta i { color: #4361ee; }
        .vp-handle { color: #94a3b8 !important; }

        .vp-actions { flex-shrink: 0; }
        .vp-action-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 9px 18px;
          border-radius: 10px;
          font-size: 0.85rem;
          font-weight: 600;
        }
        .vp-action-badge.blue { background: #e0e7ff; color: #4338ca; }
        .vp-action-badge.purple { background: #fae8ff; color: #86198f; }

        /* Body Grid */
        .vp-grid {
          display: grid;
          grid-template-columns: 1.7fr 1fr;
          gap: 32px;
          padding: 32px 40px 40px;
          border-top: 1px solid #f1f5f9;
          margin-top: 32px;
        }
        .vp-col-main, .vp-col-side { min-width: 0; }

        .vp-section {
          margin-bottom: 28px;
        }
        .vp-section:last-child { margin-bottom: 0; }
        .vp-section h3 {
          font-size: 1rem;
          font-weight: 700;
          color: #0f172a;
          margin: 0 0 16px;
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .vp-section h3 i {
          color: #4361ee;
          background: #eef2ff;
          width: 32px;
          height: 32px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.88rem;
        }

        .vp-about {
          font-size: 0.95rem;
          color: #475569;
          line-height: 1.7;
          margin: 0;
          white-space: pre-wrap;
        }
        .vp-empty-text {
          color: #94a3b8;
          font-size: 0.9rem;
          margin: 0;
          font-style: italic;
        }

        .vp-skills {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }
        .vp-skill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 14px;
          background: #f1f5f9;
          border: 1px solid #e2e8f0;
          border-radius: 999px;
          font-size: 0.82rem;
          font-weight: 600;
          color: #334155;
        }
        .vp-skill i { font-size: 0.7rem; opacity: 0.6; color: #10b981; }

        /* Jobs */
        .vp-jobs { display: flex; flex-direction: column; gap: 14px; }
        .vp-job-card {
          padding: 20px;
          border: 1px solid #e2e8f0;
          border-radius: 14px;
          background: #f8fafc;
          transition: all 0.2s;
        }
        .vp-job-card:hover { border-color: #c7d2fe; background: #fff; box-shadow: 0 6px 16px -8px rgba(67,97,238,0.15); }

        .vp-job-head {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 12px;
          margin-bottom: 10px;
        }
        .vp-job-company {
          font-size: 0.78rem;
          font-weight: 700;
          color: #4361ee;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .vp-job-head h4 {
          font-size: 1.05rem;
          font-weight: 700;
          color: #0f172a;
          margin: 4px 0 0;
        }
        .vp-job-type {
          background: #e0e7ff;
          color: #4338ca;
          padding: 4px 10px;
          border-radius: 999px;
          font-size: 0.75rem;
          font-weight: 700;
          flex-shrink: 0;
        }
        .vp-job-meta {
          display: flex;
          gap: 14px;
          font-size: 0.8rem;
          color: #64748b;
          margin-bottom: 12px;
        }
        .vp-job-meta i { color: #4361ee; margin-right: 4px; }
        .vp-job-desc {
          font-size: 0.88rem;
          color: #475569;
          line-height: 1.6;
          margin: 0 0 14px;
        }

        /* Info List */
        .vp-info-list { display: flex; flex-direction: column; gap: 0; background: #f8fafc; border-radius: 12px; padding: 4px 0; }
        .vp-info-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 14px 16px;
          border-bottom: 1px solid #e2e8f0;
          gap: 12px;
        }
        .vp-info-row:last-child { border-bottom: none; }
        .vp-info-row span {
          font-size: 0.82rem;
          color: #64748b;
          font-weight: 500;
        }
        .vp-info-row strong {
          font-size: 0.88rem;
          color: #0f172a;
          font-weight: 600;
          text-align: right;
        }

        /* Loading & Empty */
        .vp-loading, .vp-empty {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 60px 20px;
          flex-direction: column;
          gap: 16px;
          color: #64748b;
        }
        .vp-loading i { font-size: 2rem; color: #4361ee; }
        .vp-empty-card {
          background: #fff;
          padding: 40px;
          border-radius: 20px;
          border: 1px solid #e2e8f0;
          text-align: center;
          max-width: 440px;
        }
        .vp-empty-card i { font-size: 2.5rem; color: #ef4444; margin-bottom: 16px; }
        .vp-empty-card h3 { font-size: 1.2rem; font-weight: 700; color: #0f172a; margin: 0 0 8px; }
        .vp-empty-card p { color: #64748b; margin: 0 0 20px; font-size: 0.9rem; }

        /* Buttons */
        .btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 10px 18px;
          font-size: 0.88rem;
          font-weight: 600;
          font-family: inherit;
          border-radius: 10px;
          border: 1px solid transparent;
          cursor: pointer;
          transition: all 0.2s;
          text-decoration: none;
        }
        .btn-sm { padding: 8px 14px; font-size: 0.85rem; }
        .btn-primary { background: linear-gradient(100deg, #4361ee, #7209b7); color: #fff; box-shadow: 0 4px 12px -4px rgba(67,97,238,0.4); }
        .btn-primary:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 8px 16px -4px rgba(114,9,183,0.4); }
        .btn-success { background: #10b981; color: #fff; }
        .btn-success:hover { background: #059669; }
        .btn-secondary { background: #f1f5f9; color: #475569; }
        .btn:disabled { opacity: 0.6; cursor: not-allowed; }

        /* Responsive */
        @media (max-width: 900px) {
          .viewprofile-wrapper { padding-top: 80px; }
          .vp-grid { grid-template-columns: 1fr; padding: 28px 24px; gap: 24px; }
          .vp-identity { flex-direction: column; align-items: center; text-align: center; padding: 0 24px; margin-top: -70px; }
          .vp-identity-main { flex-direction: column; align-items: center; }
          .vp-name-row { justify-content: center; }
          .vp-meta { justify-content: center; }
          .vp-name-row h1 { font-size: 1.5rem; }
          .vp-avatar { width: 110px; height: 110px; font-size: 2.4rem; margin-top: 0; }
          .vp-banner { height: 100px; }
          .vp-banner-tag { font-size: 0.72rem; right: 16px; top: 16px; padding: 4px 10px; }
          .vp-grid { margin-top: 24px; }
        }
      `}</style>
    </div>
  )
}