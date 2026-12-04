import React, { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'

export default function AlumniDashboard() {
  const { user, profile, signOut, updateProfileState } = useAuth()
  const [activeTab, setActiveTab] = useState('jobs')
  const [loading, setLoading] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  // Data states
  const [myJobs, setMyJobs] = useState([])
  const [referrals, setReferrals] = useState([])
  const [connections, setConnections] = useState([])
  const [chatUser, setChatUser] = useState(null)
  const [messages, setMessages] = useState([])
  const [newMessage, setNewMessage] = useState('')

  // Job Posting Form
  const [jobForm, setJobForm] = useState({
    company_name: '',
    job_title: '',
    job_description: '',
    required_skills: '',
    location: '',
    job_type: 'full-time',
    experience_level: 'entry'
  })

  // Profile Form
  const [profileForm, setProfileForm] = useState({
    first_name: '',
    last_name: '',
    headline: '',
    about: '',
    company: '',
    skills: ''
  })

  useEffect(() => {
    if (profile) {
      setProfileForm({
        first_name: profile.first_name || '',
        last_name: profile.last_name || '',
        headline: profile.headline || '',
        about: profile.about || '',
        company: profile.company || '',
        skills: profile.skills || ''
      })
      setJobForm(prev => ({
        ...prev,
        company_name: profile.company || ''
      }))
    }
  }, [profile])

  useEffect(() => {
    if (!user) return
    fetchMyJobs()
    fetchReferrals()
    fetchConnections()

    // Poll for new connection requests and job verifications every 15 seconds
    // This fixes the issue of jobs staying "Pending" after admin approval
    const pollInterval = setInterval(() => {
      fetchConnections()
      fetchMyJobs() 
    }, 15000)

    return () => clearInterval(pollInterval)
  }, [user])

  const fetchMyJobs = async () => {
    try {
      const { data, error } = await supabase
        .from('job_postings')
        .select('*')
        .eq('alumni_id', user.id)
        .order('created_at', { ascending: false })

      if (!error && data) setMyJobs(data)
    } catch (err) {
      console.error('Error fetching jobs:', err)
    }
  }

  const fetchReferrals = async () => {
    try {
      // 1. Get the referrals WITHOUT the SQL join to avoid null reference errors
      const { data: referralsData, error: refError } = await supabase
        .from('referrals')
        .select('*, job:job_posting_id (job_title, company_name)')
        .eq('alumni_id', user.id)
        .order('created_at', { ascending: false })

      if (refError) throw refError
      if (!referralsData || referralsData.length === 0) {
        setReferrals([])
        return
      }

      // 2. Manually fetch the student profiles
      const studentIds = referralsData.map(r => r.student_id || r.user_id).filter(Boolean)
      
      let studentsData = []
      if (studentIds.length > 0) {
        const { data: sData } = await supabase
          .from('profiles')
          .select('id, first_name, last_name, college_name')
          .in('id', studentIds)
        studentsData = sData || []
      }

      // 3. Merge them together safely
      const mergedData = referralsData.map(ref => ({
        ...ref,
        student: studentsData.find(s => s.id === (ref.student_id || ref.user_id)) || null
      }))

      setReferrals(mergedData)
    } catch (err) {
      console.error('Error fetching referrals:', err)
    }
  }

  const fetchConnections = async () => {
    try {
      const { data, error } = await supabase
        .from('friend_requests')
        .select('*')
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
        .order('created_at', { ascending: false })

      if (error) {
        console.error("Supabase Error:", error)
        return
      }

      if (!data || data.length === 0) {
        setConnections([])
        return
      }

      const senderIds = data.map(c => c.sender_id)
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, role, college_name, company, headline, skills, avatar_url, username')
        .in('id', senderIds)

      const mappedData = data.map(conn => ({
        ...conn,
        sender: profilesData?.find(p => p.id === conn.sender_id) || null
      }))

      setConnections(mappedData)
    } catch (err) {
      console.error('Error fetching connections:', err)
    }
  }

  const handleAcceptConnection = async (requestId, student) => {
    try {
      const { data, error } = await supabase
        .from('friend_requests')
        .update({ status: 'accepted' })
        .eq('id', requestId)
        .eq('receiver_id', user.id)
        .select()

      if (error) throw error

      if (!data || data.length === 0) {
        toast.error('⚠️ Update blocked by RLS.', { duration: 10000 })
        return
      }

      toast.success(`Connected with ${student?.first_name || 'student'}!`)
      fetchConnections()
    } catch (err) {
      toast.error('Failed to accept connection: ' + (err.message || ''))
    }
  }

  const handleRejectConnection = async (requestId) => {
    try {
      const { data, error } = await supabase
        .from('friend_requests')
        .update({ status: 'rejected' })
        .eq('id', requestId)
        .eq('receiver_id', user.id)
        .select()

      if (error) throw error
      if (!data || data.length === 0) {
        toast.error('⚠️ Update blocked by RLS.', { duration: 8000 })
        return
      }

      toast.success('Connection request declined.')
      fetchConnections()
    } catch (err) {
      toast.error('Failed to decline request: ' + (err.message || ''))
    }
  }

  const startChatWith = (studentPerson) => {
    setChatUser(studentPerson)
    setActiveTab('messages')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handlePostJob = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const { error } = await supabase.from('job_postings').insert({
        alumni_id: user.id,
        company_name: jobForm.company_name,
        job_title: jobForm.job_title,
        job_description: jobForm.job_description,
        required_skills: jobForm.required_skills,
        location: jobForm.location,
        job_type: jobForm.job_type,
        experience_level: jobForm.experience_level,
        is_verified: false
      })

      if (error) throw error
      toast.success('Job posted successfully! Pending admin verification.')
      setJobForm({
        company_name: profile?.company || '',
        job_title: '',
        job_description: '',
        required_skills: '',
        location: '',
        job_type: 'full-time',
        experience_level: 'entry'
      })
      fetchMyJobs()
      setActiveTab('jobs')
    } catch (err) {
      toast.error(err.message || 'Failed to post job.')
    } finally {
      setLoading(false)
    }
  }

  const handleReferralDecision = async (referralId, status) => {
    try {
      const { error } = await supabase
        .from('referrals')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', referralId)

      if (error) throw error
      toast.success(`Referral marked as ${status}!`)
      fetchReferrals()
    } catch (err) {
      toast.error('Failed to update referral.')
    }
  }

  const handleDeleteJob = async (jobId) => {
    if (!window.confirm('Are you sure you want to delete this job posting?')) return
    try {
      const { error } = await supabase.from('job_postings').delete().eq('id', jobId)
      if (error) throw error
      toast.success('Job deleted.')
      fetchMyJobs()
    } catch (err) {
      toast.error('Failed to delete job.')
    }
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const { error } = await supabase
        .from('profiles')
        .update(profileForm)
        .eq('id', user.id)

      if (error) throw error
      toast.success('Profile updated!')
      updateProfileState(profileForm)
    } catch (err) {
      toast.error('Failed to update profile.')
    } finally {
      setLoading(false)
    }
  }

  // Real-time Chat
  useEffect(() => {
    if (!chatUser || !user) return

    const fetchMessages = async () => {
      const { data } = await supabase
        .from('messages')
        .select('*')
        .or(`and(sender_id.eq.${user.id},receiver_id.eq.${chatUser.id}),and(sender_id.eq.${chatUser.id},receiver_id.eq.${user.id})`)
        .order('created_at', { ascending: true })

      if (data) setMessages(data)
    }

    fetchMessages()

    const channel = supabase
      .channel(`chat_alumni_${user.id}_${chatUser.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          if (
            (payload.new.sender_id === user.id && payload.new.receiver_id === chatUser.id) ||
            (payload.new.sender_id === chatUser.id && payload.new.receiver_id === user.id)
          ) {
            setMessages(prev => [...prev, payload.new])
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [chatUser, user])

  const handleSendMessage = async (e) => {
    e.preventDefault()
    if (!newMessage.trim() || !chatUser) return

    const msg = newMessage.trim()
    setNewMessage('')

    try {
      await supabase.from('messages').insert({
        sender_id: user.id,
        receiver_id: chatUser.id,
        content: msg
      })
    } catch (err) {
      toast.error('Could not send message.')
    }
  }

  const pendingRequests = connections.filter(c => {
    const rId = c.receiver_id || c.receiver?.id
    return rId === user?.id && c.status === 'pending'
  })

  const acceptedConnections = connections
    .filter(c => c.status === 'accepted')
    .map(c => (c.sender_id === user?.id || c.sender?.id === user?.id) ? c.receiver : c.sender)
    .filter(Boolean)

  return (
    <div className="dashboard-layout">

      {/* Mobile Toggle */}
      <button
        className="mobile-dashboard-toggle"
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
      >
        <i className={`fas fa-${mobileMenuOpen ? 'times' : 'bars'}`}></i>
      </button>

      {mobileMenuOpen && (
        <div className="sidebar-overlay active" onClick={() => setMobileMenuOpen(false)} />
      )}

      {/* ================= Sidebar ================= */}
      <aside className={`sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <img
            src="/logo.png"
            alt="Logo"
            onError={(e) => { e.currentTarget.style.display = 'none' }}
          />
          <span>ReferralBridge</span>
          <button
            className="sidebar-close"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close menu"
          >
            <i className="fas fa-times"></i>
          </button>
        </div>

        <div className="sidebar-profile">
          <div className="sidebar-avatar alumni-avatar">
            <i className="fas fa-user-tie"></i>
          </div>
          <div className="sidebar-userinfo">
            <h4>{profile?.first_name ? `${profile.first_name} ${profile.last_name || ''}` : 'Alumni'}</h4>
            <p>{profile?.company || profile?.headline || 'Alumni Mentor'}</p>
          </div>
        </div>

        <nav className="sidebar-nav">
          {[
            { id: 'profile', icon: 'fa-user', label: 'Profile' },
            { id: 'post-job', icon: 'fa-plus-circle', label: 'Post Job' },
            { id: 'jobs', icon: 'fa-briefcase', label: 'My Jobs', badge: myJobs.length },
            { id: 'referrals', icon: 'fa-clipboard-check', label: 'Referrals', badge: referrals.length },
            { id: 'connections', icon: 'fa-user-friends', label: 'Connections', badge: pendingRequests.length },
            { id: 'messages', icon: 'fa-envelope', label: 'Messages' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => { setActiveTab(tab.id); setMobileMenuOpen(false); }}
              className={`nav-item ${activeTab === tab.id ? 'active' : ''}`}
            >
              <i className={`fas ${tab.icon}`}></i>
              <span>{tab.label}</span>
              {tab.badge > 0 && <span className="nav-badge">{tab.badge}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button onClick={signOut} className="logout-btn">
            <i className="fas fa-sign-out-alt"></i>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* ================= Main Content ================= */}
      <main className="dashboard-main">
        <div className="dashboard-content">

          {/* Welcome Banner */}
          <div className="welcome-banner">
            <div className="welcome-text">
              <div className="welcome-tags">
                <span className="welcome-badge">ALUMNI PORTAL</span>
                {profile?.company && (
                  <span className="welcome-college">
                    <i className="fas fa-building"></i> {profile.company}
                  </span>
                )}
              </div>
              <h2>Welcome, {profile?.first_name || 'Alumni'}! 👋</h2>
              <p>Post jobs and help students launch their careers through referrals.</p>
            </div>

            <div className="welcome-stats">
              <div className="stat-item" onClick={() => setActiveTab('jobs')}>
                <div className="stat-number">{myJobs.length}</div>
                <div className="stat-label">Jobs Posted</div>
              </div>
              <div className="stat-divider" />
              <div className="stat-item" onClick={() => setActiveTab('referrals')}>
                <div className="stat-number">{referrals.filter(r => r.status === 'pending').length}</div>
                <div className="stat-label">Pending Referrals</div>
              </div>
              <div className="stat-divider" />
              <div className="stat-item" onClick={() => setActiveTab('connections')}>
                <div className="stat-number" style={{ color: pendingRequests.length > 0 ? '#d97706' : '#0f172a' }}>
                  {pendingRequests.length}
                </div>
                <div className="stat-label">Connect Requests</div>
              </div>
              <div className="stat-divider" />
              <div className="stat-item" onClick={() => setActiveTab('connections')}>
                <div className="stat-number">{acceptedConnections.length}</div>
                <div className="stat-label">Mentees</div>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="tabs-container">
            {[
              { id: 'jobs', icon: 'fa-briefcase', label: 'My Jobs', badge: myJobs.length },
              { id: 'referrals', icon: 'fa-clipboard-check', label: 'Referrals', badge: referrals.length },
              { id: 'connections', icon: 'fa-user-friends', label: 'Connections', badge: pendingRequests.length },
              { id: 'messages', icon: 'fa-comments', label: 'Messages' },
              { id: 'profile', icon: 'fa-user-edit', label: 'Profile' },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
              >
                <i className={`fas ${tab.icon}`}></i> {tab.label}
                {tab.badge > 0 && <span className="tab-badge">{tab.badge}</span>}
              </button>
            ))}
          </div>

          {/* ================= TAB: POST JOB ================= */}
          {activeTab === 'post-job' && (
            <div className="profile-container">
              <div className="section-header">
                <h2>Post a Job Opportunity</h2>
                <p>Submit a job opening for admin verification.</p>
              </div>

              <form onSubmit={handlePostJob} className="profile-form">
                <div className="form-row">
                  <div className="form-group">
                    <label>Company Name *</label>
                    <input type="text" placeholder="e.g. Google, Microsoft" value={jobForm.company_name} onChange={(e) => setJobForm({ ...jobForm, company_name: e.target.value })} required />
                  </div>
                  <div className="form-group">
                    <label>Job Title *</label>
                    <input type="text" placeholder="e.g. Software Engineer" value={jobForm.job_title} onChange={(e) => setJobForm({ ...jobForm, job_title: e.target.value })} required />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Location</label>
                    <input type="text" placeholder="e.g. Bangalore / Remote" value={jobForm.location} onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Job Type</label>
                    <select value={jobForm.job_type} onChange={(e) => setJobForm({ ...jobForm, job_type: e.target.value })}>
                      <option value="full-time">Full-time</option>
                      <option value="internship">Internship</option>
                      <option value="part-time">Part-time</option>
                      <option value="contract">Contract</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label>Required Skills (Comma-separated) *</label>
                  <input type="text" placeholder="e.g. React, Node.js, SQL" value={jobForm.required_skills} onChange={(e) => setJobForm({ ...jobForm, required_skills: e.target.value })} required />
                </div>

                <div className="form-group">
                  <label>Job Description *</label>
                  <textarea rows={4} placeholder="Describe the role, responsibilities, and qualifications..." value={jobForm.job_description} onChange={(e) => setJobForm({ ...jobForm, job_description: e.target.value })} required />
                </div>

                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Posting...' : 'Post Job'}
                </button>
              </form>
            </div>
          )}

          {/* ================= TAB: MY JOBS ================= */}
          {activeTab === 'jobs' && (
            <div>
              <div className="section-header with-action">
                <div>
                  <h2>My Job Postings</h2>
                  <p>Manage your listings and view verification status.</p>
                </div>
                <button onClick={() => setActiveTab('post-job')} className="btn btn-primary">
                  <i className="fas fa-plus"></i> Post New Job
                </button>
              </div>

              {myJobs.length === 0 ? (
                <div className="empty-state">
                  <i className="fas fa-briefcase"></i>
                  <h3>No jobs posted yet</h3>
                  <p>Click "Post New Job" to create your first referral opportunity.</p>
                </div>
              ) : (
                <div className="job-grid">
                  {myJobs.map((job) => (
                    <div key={job.id} className="job-card">
                      <div className="job-header">
                        <div>
                          <h3 className="job-title">{job.job_title}</h3>
                          <div className="job-company">{job.company_name} • {job.location || 'Remote'}</div>
                        </div>
                        <span className={`badge ${job.is_verified ? 'badge-green' : 'badge-orange'}`}>
                          {job.is_verified ? 'Verified & Live' : 'Pending Approval'}
                        </span>
                      </div>
                      <p className="job-description">{job.job_description}</p>
                      <div className="job-actions" style={{ borderTop: '1px solid #f1f5f9', paddingTop: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Posted on {new Date(job.created_at).toLocaleDateString()}</span>
                        <button onClick={() => handleDeleteJob(job.id)} className="btn btn-danger btn-sm">
                          <i className="fas fa-trash"></i> Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ================= TAB: REFERRALS ================= */}
          {activeTab === 'referrals' && (
            <div>
              <div className="section-header">
                <h2>Student Referral Requests</h2>
                <p>Review students applying for your job postings.</p>
              </div>

              {referrals.length === 0 ? (
                <div className="empty-state">
                  <i className="fas fa-clipboard-check"></i>
                  <h3>No referral requests</h3>
                  <p>When students apply to your job postings, they will appear here.</p>
                </div>
              ) : (
                <div className="applications-list">
                  {referrals.map((ref) => (
                    <div key={ref.id} className="application-card">
                      <div className="application-header">
                        <div>
                          <h3>{ref.student?.first_name || 'Unknown'} {ref.student?.last_name || 'Student'}</h3>
                          <div className="app-company">Applying for: <strong>{ref.job?.job_title || 'N/A'}</strong></div>
                          <div className="app-meta">College: {ref.student?.college_name || 'N/A'} • Applied on {new Date(ref.created_at).toLocaleDateString()}</div>
                        </div>
                        <span className={`badge ${ref.status === 'approved' ? 'badge-green' : ref.status === 'rejected' ? 'badge-red' : 'badge-orange'}`}>
                          {ref.status}
                        </span>
                      </div>

                      <div className="app-message-box">
                        <strong>Student Note:</strong>
                        <p>{ref.application_message || 'No message provided.'}</p>
                      </div>

                      {ref.status === 'pending' && (
                        <div style={{ display: 'flex', gap: '10px', marginTop: '16px', flexWrap: 'wrap' }}>
                          <button onClick={() => handleReferralDecision(ref.id, 'approved')} className="btn btn-success">
                            <i className="fas fa-check"></i> Accept Referral
                          </button>
                          <button onClick={() => handleReferralDecision(ref.id, 'rejected')} className="btn btn-danger">
                            <i className="fas fa-times"></i> Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ================= TAB: CONNECTIONS ================= */}
          {activeTab === 'connections' && (
            <div>
              <div className="section-header">
                <h2>Student Mentorship Connections</h2>
                <p>Manage incoming student connect requests and network with your mentees.</p>
              </div>

              {/* Pending Requests */}
              <div style={{ marginBottom: '40px' }}>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <i className="fas fa-user-clock" style={{ color: '#f59e0b' }}></i> Pending Requests ({pendingRequests.length})
                </h3>

                {pendingRequests.length === 0 ? (
                  <div className="empty-state">
                    <i className="fas fa-user-check" style={{ color: '#10b981' }}></i>
                    <h3>All Caught Up!</h3>
                    <p>No pending connection requests from students right now.</p>
                  </div>
                ) : (
                  <div className="alumni-grid">
                    {pendingRequests.map((req) => {
                      const student = req.sender
                      const skills = typeof student?.skills === 'string' ? student.skills.split(',').slice(0, 3) : []
                      return (
                        <div key={req.id} className="alumni-card">
                          <div className="alumni-card-header">
                            <div className="alumni-avatar" style={{ background: '#eef2ff', color: '#4361ee' }}>
                              {student?.first_name?.charAt(0) || 'S'}
                            </div>
                            <div>
                              <h4>{student?.first_name} {student?.last_name}</h4>
                              <div className="alumni-role">{student?.college_name || 'Student Member'}</div>
                              <div className="alumni-college"><i className="fas fa-user-graduate"></i> Student</div>
                            </div>
                          </div>

                          {student?.headline && (
                            <p className="alumni-bio" style={{ fontStyle: 'italic' }}>"{student.headline}"</p>
                          )}

                          {skills.length > 0 && (
                            <div className="alumni-skills">
                              {skills.map((s, i) => <span key={i} className="skill-pill">{String(s).trim()}</span>)}
                            </div>
                          )}

                          <div className="alumni-actions">
                            <button onClick={() => handleAcceptConnection(req.id, student)} className="btn btn-success btn-full">
                              <i className="fas fa-check"></i> Accept
                            </button>
                            <button onClick={() => handleRejectConnection(req.id)} className="btn btn-danger">
                              <i className="fas fa-times"></i>
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Accepted Connections */}
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <i className="fas fa-user-friends" style={{ color: '#4361ee' }}></i> Connected Students ({acceptedConnections.length})
                </h3>

                {acceptedConnections.length === 0 ? (
                  <div className="empty-state">
                    <i className="fas fa-comments"></i>
                    <h3>No Active Connections</h3>
                    <p>Once you accept student requests, you can message them directly.</p>
                  </div>
                ) : (
                  <div className="alumni-grid">
                    {acceptedConnections.map((st) => (
                      <div key={st.id} className="alumni-card connected-row">
                        <div className="alumni-card-header">
                          <div className="alumni-avatar" style={{ background: '#eef2ff', color: '#4361ee' }}>
                            {st?.first_name?.charAt(0) || 'S'}
                          </div>
                          <div>
                            <h4>{st?.first_name} {st?.last_name}</h4>
                            <div className="alumni-role">{st?.college_name || 'Student'}</div>
                          </div>
                        </div>
                        <button onClick={() => startChatWith(st)} className="btn btn-primary btn-sm">
                          <i className="fas fa-comments"></i> Chat
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= TAB: MESSAGES ================= */}
          {activeTab === 'messages' && (
            <div>
              <div className="section-header">
                <h2>Direct Messages</h2>
                <p>Chat with connected students and advise them.</p>
              </div>

              {pendingRequests.length > 0 && (
                <div className="msg-alert">
                  <div className="msg-alert-text">
                    <i className="fas fa-bell" style={{ color: '#f59e0b' }}></i>
                    You have <strong>{pendingRequests.length}</strong> new student connection request(s) waiting for your review.
                  </div>
                  <button onClick={() => setActiveTab('connections')} className="btn btn-outline btn-sm" style={{ borderColor: '#fcd34d', color: '#b45309' }}>
                    View Requests
                  </button>
                </div>
              )}

              <div className="chat-layout">
                <div className={`chat-sidebar ${chatUser ? 'hide-on-mobile' : ''}`}>
                  <div className="chat-sidebar-header">Conversations</div>
                  <div className="chat-list">
                    {acceptedConnections.length === 0 ? (
                      <p className="chat-empty">No connections yet.</p>
                    ) : (
                      acceptedConnections.map((c) => (
                        <div key={c.id} onClick={() => setChatUser(c)} className={`chat-user-item ${chatUser?.id === c.id ? 'active' : ''}`}>
                          <div className="chat-avatar">{c.first_name ? c.first_name[0] : 'S'}</div>
                          <div>
                            <div className="chat-name">{c.first_name} {c.last_name}</div>
                            <div className="chat-company">{c.college_name || 'Student'}</div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className={`chat-thread ${!chatUser ? 'hide-on-mobile' : ''}`}>
                  {chatUser ? (
                    <>
                      <div className="chat-thread-header">
                        <button className="chat-back-btn" onClick={() => setChatUser(null)} aria-label="Back to conversations">
                          <i className="fas fa-arrow-left"></i>
                        </button>
                        <span>{chatUser.first_name} {chatUser.last_name}</span>
                      </div>
                      <div className="chat-messages">
                        {messages.map((m) => {
                          const isMe = m.sender_id === user.id
                          return <div key={m.id} className={`message-bubble ${isMe ? 'sent' : 'received'}`}>{m.content}</div>
                        })}
                      </div>
                      <form onSubmit={handleSendMessage} className="chat-input-area">
                        <input type="text" placeholder="Type advice or feedback..." value={newMessage} onChange={(e) => setNewMessage(e.target.value)} />
                        <button type="submit" className="btn btn-primary"><i className="fas fa-paper-plane"></i></button>
                      </form>
                    </>
                  ) : (
                    <div className="chat-placeholder">Select a student to message</div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB: PROFILE ================= */}
          {activeTab === 'profile' && (
            <div className="profile-container">
              <div className="section-header">
                <h2>Alumni Profile</h2>
                <p>Update your career experience and company information.</p>
              </div>

              <form onSubmit={handleSaveProfile} className="profile-form">
                <div className="form-row">
                  <div className="form-group">
                    <label>First Name</label>
                    <input type="text" value={profileForm.first_name} onChange={(e) => setProfileForm({ ...profileForm, first_name: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Last Name</label>
                    <input type="text" value={profileForm.last_name} onChange={(e) => setProfileForm({ ...profileForm, last_name: e.target.value })} />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Current Company</label>
                    <input type="text" value={profileForm.company} onChange={(e) => setProfileForm({ ...profileForm, company: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Job Title / Headline</label>
                    <input type="text" value={profileForm.headline} onChange={(e) => setProfileForm({ ...profileForm, headline: e.target.value })} />
                  </div>
                </div>

                <div className="form-group">
                  <label>Skills / Expertise</label>
                  <input type="text" value={profileForm.skills} onChange={(e) => setProfileForm({ ...profileForm, skills: e.target.value })} />
                </div>

                <div className="form-group">
                  <label>About Me / Mentorship Summary</label>
                  <textarea rows={4} value={profileForm.about} onChange={(e) => setProfileForm({ ...profileForm, about: e.target.value })} />
                </div>

                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Saving...' : 'Save Profile'}
                </button>
              </form>
            </div>
          )}

        </div>
      </main>

      {/* ================= Scoped Styles ================= */}
      <style>{`
        .dashboard-layout { display: flex; min-height: 100vh; min-height: 100dvh; background: #f8fafc; font-family: inherit; }

        /* ---------- Sidebar ---------- */
        .sidebar {
          width: 280px; background: #ffffff; border-right: 1px solid #e2e8f0;
          display: flex; flex-direction: column; position: fixed; inset: 0 auto 0 0; z-index: 100;
          transition: transform 0.3s ease; overflow-y: auto; -webkit-overflow-scrolling: touch;
        }
        .sidebar-brand {
          height: 72px; display: flex; align-items: center; gap: 12px; padding: 0 24px;
          border-bottom: 1px solid #e2e8f0; flex-shrink: 0; position: sticky; top: 0;
          background: #fff; z-index: 2;
        }
        .sidebar-brand img { height: 32px; object-fit: contain; }
        .sidebar-brand span { font-size: 1.15rem; font-weight: 800; color: #0f172a; letter-spacing: -0.02em; flex: 1; }
        .sidebar-close {
          display: none; width: 36px; height: 36px; border-radius: 8px; border: 1px solid #e2e8f0;
          background: #fff; color: #64748b; font-size: 1rem; cursor: pointer;
          align-items: center; justify-content: center; transition: all 0.2s;
        }
        .sidebar-close:hover { background: #f1f5f9; color: #0f172a; }

        .sidebar-profile { padding: 24px; display: flex; align-items: center; gap: 14px; border-bottom: 1px solid #e2e8f0; flex-shrink: 0; }
        .sidebar-avatar { width: 42px; height: 42px; border-radius: 12px; background: #e0f2fe; color: #0284c7; display: flex; align-items: center; justify-content: center; font-size: 1.1rem; flex-shrink: 0; }
        .sidebar-userinfo { min-width: 0; }
        .sidebar-userinfo h4 { margin: 0; font-size: 0.95rem; font-weight: 700; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 160px; }
        .sidebar-userinfo p { margin: 2px 0 0; font-size: 0.78rem; color: #64748b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 160px; }

        .sidebar-nav { flex: 1; padding: 20px 16px; display: flex; flex-direction: column; gap: 4px; }
        .nav-item {
          display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-radius: 10px;
          background: transparent; border: none; color: #64748b; font-size: 0.92rem; font-weight: 600;
          cursor: pointer; transition: all 0.2s; width: 100%; text-align: left; font-family: inherit; min-height: 44px;
        }
        .nav-item:hover { background: #f1f5f9; color: #0f172a; }
        .nav-item.active { background: #eef2ff; color: #4361ee; }
        .nav-item i { font-size: 1.05rem; width: 20px; text-align: center; flex-shrink: 0; }
        .nav-badge { margin-left: auto; background: #ef4444; color: #fff; font-size: 0.72rem; font-weight: 700; padding: 2px 8px; border-radius: 999px; }

        .sidebar-footer { padding: 20px; border-top: 1px solid #e2e8f0; flex-shrink: 0; }
        .logout-btn {
          display: flex; align-items: center; gap: 10px; width: 100%; padding: 12px 16px;
          border-radius: 10px; background: #f8fafc; border: 1px solid #e2e8f0; color: #64748b;
          font-weight: 600; font-family: inherit; cursor: pointer; transition: all 0.2s; min-height: 44px;
        }
        .logout-btn:hover { background: #fee2e2; color: #dc2626; border-color: #fecaca; }

        /* ---------- Main ---------- */
        .dashboard-main { flex: 1; margin-left: 280px; padding: 32px 40px; min-width: 0; width: 100%; }
        .dashboard-content { max-width: 1200px; margin: 0 auto; width: 100%; }

        /* ---------- Welcome Banner ---------- */
        .welcome-banner {
          background: #ffffff;
          background-image: radial-gradient(circle at 100% 0%, #eff6ff 0%, transparent 60%);
          border: 1px solid #e2e8f0; border-radius: 20px; padding: 40px;
          display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap;
          gap: 30px; margin-bottom: 32px; color: #0f172a; position: relative; overflow: hidden;
          box-shadow: 0 4px 12px rgba(15,23,42,0.03);
        }
        .welcome-tags { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; flex-wrap: wrap; }
        .welcome-badge { background: #eff6ff; color: #4361ee; padding: 4px 12px; border-radius: 20px; font-size: 0.75rem; font-weight: 700; letter-spacing: 0.05em; border: 1px solid #bfdbfe; }
        .welcome-college { font-size: 0.85rem; color: #64748b; display: flex; align-items: center; gap: 6px; }
        .welcome-text h2 { font-size: 1.85rem; font-weight: 800; margin: 0 0 8px; color: #0f172a; letter-spacing: -0.02em; line-height: 1.2; }
        .welcome-text p { margin: 0; color: #475569; font-size: 0.96rem; max-width: 480px; }

        .welcome-stats { display: flex; align-items: center; gap: 24px; background: #f8fafc; padding: 20px 32px; border-radius: 16px; border: 1px solid #e2e8f0; }
        .stat-item { text-align: center; cursor: pointer; transition: transform 0.2s; }
        .stat-item:hover { transform: translateY(-2px); }
        .stat-number { font-size: 1.6rem; font-weight: 800; line-height: 1.1; color: #0f172a; }
        .stat-label { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; margin-top: 4px; font-weight: 600; }
        .stat-divider { width: 1px; height: 40px; background: #e2e8f0; flex-shrink: 0; }

        /* ---------- Tabs ---------- */
        .tabs-container {
          display: flex; gap: 8px; border-bottom: 1px solid #e2e8f0; margin-bottom: 28px;
          overflow-x: auto; padding-bottom: 1px; scrollbar-width: none; -ms-overflow-style: none;
        }
        .tabs-container::-webkit-scrollbar { display: none; }
        .tab-btn {
          display: inline-flex; align-items: center; gap: 8px; padding: 12px 20px;
          background: transparent; border: none; border-bottom: 2px solid transparent; color: #64748b;
          font-size: 0.92rem; font-weight: 600; font-family: inherit; cursor: pointer;
          transition: all 0.2s; white-space: nowrap; flex-shrink: 0; min-height: 44px;
        }
        .tab-btn:hover { color: #0f172a; }
        .tab-btn.active { color: #4361ee; border-bottom-color: #4361ee; }
        .tab-badge { background: #f1f5f9; color: #475569; padding: 2px 8px; border-radius: 999px; font-size: 0.75rem; }
        .tab-btn.active .tab-badge { background: #eef2ff; color: #4361ee; }

        /* ---------- Section Headers ---------- */
        .section-header { margin-bottom: 24px; }
        .section-header h2 { font-size: 1.4rem; font-weight: 800; color: #0f172a; margin: 0 0 4px; letter-spacing: -0.02em; line-height: 1.25; }
        .section-header p { color: #64748b; font-size: 0.92rem; margin: 0; }
        .section-header.with-action { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px; }

        /* ---------- Empty State ---------- */
        .empty-state { text-align: center; padding: 64px 20px; background: #fff; border-radius: 16px; border: 1px dashed #cbd5e1; }
        .empty-state i { font-size: 2.5rem; color: #94a3b8; margin-bottom: 16px; }
        .empty-state h3 { font-size: 1.1rem; font-weight: 700; color: #0f172a; margin: 0 0 8px; }
        .empty-state p { color: #64748b; font-size: 0.9rem; margin: 0; }

        /* ---------- Cards ---------- */
        .job-grid, .alumni-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 20px; }
        .job-card, .alumni-card { background: #fff; border-radius: 16px; border: 1px solid #e2e8f0; padding: 24px; display: flex; flex-direction: column; transition: transform 0.2s, box-shadow 0.2s; }
        .job-card:hover, .alumni-card:hover { transform: translateY(-3px); box-shadow: 0 12px 24px -10px rgba(15,23,42,0.1); }

        .job-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 16px; flex-wrap: wrap; }
        .job-title { font-size: 1.15rem; font-weight: 700; color: #0f172a; margin: 0 0 4px; word-break: break-word; }
        .job-company { font-size: 0.85rem; font-weight: 600; color: #4361ee; }
        .job-description { font-size: 0.9rem; color: #475569; line-height: 1.6; margin-bottom: 16px; flex: 1; word-break: break-word; }

        .alumni-card-header { display: flex; align-items: center; gap: 16px; margin-bottom: 16px; min-width: 0; }
        .alumni-avatar { width: 52px; height: 52px; border-radius: 50%; background: #eef2ff; color: #4361ee; display: flex; align-items: center; justify-content: center; font-size: 1.3rem; font-weight: 700; flex-shrink: 0; }
        .alumni-card-header h4 { font-size: 1.1rem; font-weight: 700; color: #0f172a; margin: 0 0 2px; word-break: break-word; }
        .alumni-role { color: #475569; font-weight: 600; font-size: 0.85rem; }
        .alumni-college { color: #64748b; font-size: 0.78rem; margin-top: 4px; }
        .alumni-college i { margin-right: 4px; color: #4361ee; }
        .alumni-bio { font-size: 0.88rem; color: #4b5563; line-height: 1.5; margin-bottom: 16px; flex: 1; }
        .alumni-skills { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 20px; }
        .skill-pill { background: #f1f5f9; color: #334155; padding: 4px 10px; border-radius: 6px; font-size: 0.78rem; font-weight: 600; }
        .alumni-actions { display: flex; gap: 10px; margin-top: auto; flex-wrap: wrap; }

        /* Connected student row */
        .connected-row { flex-direction: row; align-items: center; justify-content: space-between; gap: 12px; }
        .connected-row .alumni-card-header { margin-bottom: 0; }

        /* ---------- Applications ---------- */
        .applications-list { display: flex; flex-direction: column; gap: 16px; }
        .application-card { background: #fff; border-radius: 16px; border: 1px solid #e2e8f0; padding: 24px; }
        .application-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 16px; flex-wrap: wrap; }
        .application-header h3 { font-size: 1.2rem; font-weight: 700; color: #0f172a; margin: 0 0 4px; }
        .app-company { color: #475569; font-weight: 500; font-size: 0.95rem; }
        .app-meta { color: #64748b; font-size: 0.85rem; margin-top: 4px; }
        .app-message-box { background: #f8fafc; padding: 16px; border-radius: 10px; border: 1px solid #f1f5f9; }
        .app-message-box strong { font-size: 0.85rem; color: #1f2937; display: block; margin-bottom: 6px; }
        .app-message-box p { margin: 0; font-size: 0.9rem; color: #475569; line-height: 1.5; }

        /* ---------- Buttons ---------- */
        .btn {
          display: inline-flex; align-items: center; justify-content: center; gap: 8px;
          padding: 10px 18px; font-size: 0.88rem; font-weight: 600; font-family: inherit;
          border-radius: 10px; border: 1px solid transparent; cursor: pointer; transition: all 0.2s;
          text-decoration: none; min-height: 40px; white-space: nowrap;
        }
        .btn-sm { padding: 8px 14px; font-size: 0.85rem; min-height: 36px; }
        .btn-full { width: 100%; }
        .btn-primary { background: #4361ee; color: #fff; box-shadow: 0 4px 12px -4px rgba(67,97,238,0.4); }
        .btn-primary:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 8px 16px -4px rgba(67,97,238,0.5); }
        .btn-success { background: #10b981; color: #fff; }
        .btn-success:hover:not(:disabled) { background: #059669; }
        .btn-danger { background: #ef4444; color: #fff; }
        .btn-danger:hover:not(:disabled) { background: #dc2626; }
        .btn-outline { background: #fff; border-color: #cbd5e1; color: #0f172a; }
        .btn-outline:hover { background: #f8fafc; border-color: #94a3b8; }
        .btn:disabled { opacity: 0.6; cursor: not-allowed; }

        /* ---------- Badges ---------- */
        .badge { display: inline-flex; padding: 4px 10px; border-radius: 999px; font-size: 0.75rem; font-weight: 700; text-transform: capitalize; letter-spacing: 0.02em; white-space: nowrap; }
        .badge-blue { background: #e0e7ff; color: #4338ca; }
        .badge-green { background: #dcfce7; color: #15803d; }
        .badge-red { background: #fee2e2; color: #b91c1c; }
        .badge-orange { background: #ffedd5; color: #c2410c; }

        /* ---------- Messages alert ---------- */
        .msg-alert {
          background: #fffbeb; border: 1px solid #fef3c7; border-radius: 12px; padding: 16px 20px;
          margin-bottom: 24px; display: flex; align-items: center; justify-content: space-between;
          flex-wrap: wrap; gap: 12px;
        }
        .msg-alert-text { display: flex; align-items: center; gap: 10px; color: #92400e; font-size: 0.92rem; font-weight: 500; flex-wrap: wrap; }

        /* ---------- Chat ---------- */
        .chat-layout { display: flex; height: 600px; background: #fff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; }
        .chat-sidebar { width: 320px; border-right: 1px solid #e2e8f0; display: flex; flex-direction: column; background: #f8fafc; flex-shrink: 0; }
        .chat-sidebar-header { padding: 20px; border-bottom: 1px solid #e2e8f0; font-weight: 700; color: #0f172a; background: #fff; }
        .chat-list { flex: 1; overflow-y: auto; padding: 8px; }
        .chat-user-item { display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-radius: 10px; cursor: pointer; transition: background 0.2s; min-height: 44px; }
        .chat-user-item:hover { background: #f1f5f9; }
        .chat-user-item.active { background: #eef2ff; }
        .chat-avatar { width: 40px; height: 40px; border-radius: 50%; background: #4361ee; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 1rem; flex-shrink: 0; }
        .chat-name { font-weight: 600; font-size: 0.9rem; color: #0f172a; }
        .chat-company { font-size: 0.75rem; color: #64748b; }
        .chat-empty { padding: 20px; text-align: center; font-size: 0.85rem; color: #64748b; }

        .chat-thread { flex: 1; display: flex; flex-direction: column; background: #fff; min-width: 0; }
        .chat-thread-header { padding: 20px; border-bottom: 1px solid #e2e8f0; font-weight: 700; color: #0f172a; display: flex; align-items: center; gap: 12px; }
        .chat-back-btn { display: none; width: 36px; height: 36px; border-radius: 8px; border: 1px solid #e2e8f0; background: #fff; color: #0f172a; cursor: pointer; align-items: center; justify-content: center; flex-shrink: 0; }
        .chat-messages { flex: 1; padding: 24px; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; background: #f8fafc; }
        .message-bubble { max-width: 70%; padding: 12px 16px; border-radius: 14px; font-size: 0.92rem; line-height: 1.5; word-break: break-word; }
        .message-bubble.sent { background: #4361ee; color: #fff; align-self: flex-end; border-bottom-right-radius: 4px; }
        .message-bubble.received { background: #fff; color: #0f172a; align-self: flex-start; border: 1px solid #e2e8f0; border-bottom-left-radius: 4px; }
        .chat-input-area { padding: 16px 20px; border-top: 1px solid #e2e8f0; display: flex; gap: 12px; background: #fff; }
        .chat-input-area input { flex: 1; padding: 12px 16px; border: 1px solid #cbd5e1; border-radius: 10px; font-family: inherit; font-size: 0.92rem; min-width: 0; }
        .chat-input-area input:focus { outline: none; border-color: #4361ee; box-shadow: 0 0 0 3px rgba(67, 97, 238, 0.1); }
        .chat-placeholder { display: flex; align-items: center; justify-content: center; height: 100%; color: #94a3b8; font-size: 0.95rem; padding: 20px; text-align: center; }

        /* ---------- Forms ---------- */
        .profile-container { max-width: 750px; width: 100%; }
        .profile-form { background: #fff; border-radius: 16px; border: 1px solid #e2e8f0; padding: 32px; }
        .form-group { margin-bottom: 20px; }
        .form-group label { display: block; font-size: 0.85rem; font-weight: 600; color: #334155; margin-bottom: 8px; }
        .form-group input, .form-group textarea, .form-group select { width: 100%; padding: 12px 16px; border: 1px solid #cbd5e1; border-radius: 10px; font-size: 0.92rem; font-family: inherit; color: #0f172a; background: #f8fafc; transition: all 0.2s; }
        .form-group input:focus, .form-group textarea:focus, .form-group select:focus { outline: none; background: #fff; border-color: #4361ee; box-shadow: 0 0 0 4px rgba(67, 97, 238, 0.1); }
        .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }

        /* ---------- Mobile Toggle & Overlay ---------- */
        .mobile-dashboard-toggle {
          display: none; position: fixed; right: 24px; bottom: calc(24px + env(safe-area-inset-bottom, 0px));
          width: 56px; height: 56px; border-radius: 50%; background: #0f172a; color: #fff; border: none;
          font-size: 1.2rem; box-shadow: 0 8px 24px rgba(0,0,0,0.2); z-index: 200; cursor: pointer;
          align-items: center; justify-content: center;
        }
        .sidebar-overlay { display: none; position: fixed; inset: 0; background: rgba(15, 23, 42, 0.4); backdrop-filter: blur(2px); z-index: 99; }

        /* ---------- TABLET (<=1024px) ---------- */
        @media (max-width: 1024px) {
          .sidebar { transform: translateX(-100%); box-shadow: 0 0 40px rgba(0,0,0,0.15); }
          .sidebar.mobile-open { transform: translateX(0); }
          .sidebar-close { display: flex; }
          .dashboard-main { margin-left: 0; padding: 24px 20px; }
          .mobile-dashboard-toggle { display: flex; }
          .sidebar-overlay { display: block; }
          .welcome-banner { padding: 28px; }
          .welcome-stats { width: 100%; justify-content: space-around; flex-wrap: wrap; gap: 16px; padding: 16px 20px; }
          .chat-sidebar { width: 260px; }
        }

        /* ---------- PHONE (<=768px) ---------- */
        @media (max-width: 768px) {
          .dashboard-main { padding: 20px 14px; }
          .welcome-banner { padding: 24px 20px; gap: 20px; border-radius: 16px; margin-bottom: 24px; }
          .welcome-text h2 { font-size: 1.5rem; }
          .welcome-text p { font-size: 0.9rem; }

          .welcome-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 16px; }
          .stat-divider { display: none; }
          .stat-item { padding: 8px 4px; }
          .stat-number { font-size: 1.35rem; }
          .stat-label { font-size: 0.68rem; letter-spacing: 0.03em; }

          .tabs-container { gap: 2px; margin-bottom: 20px; }
          .tab-btn { padding: 10px 12px; font-size: 0.82rem; }
          .tab-btn i { font-size: 0.9rem; }

          .job-grid, .alumni-grid { grid-template-columns: 1fr; gap: 14px; }
          .job-card, .alumni-card, .application-card, .profile-form { padding: 18px; border-radius: 14px; }

          .section-header h2 { font-size: 1.2rem; }
          .section-header.with-action { flex-direction: column; align-items: stretch; }
          .section-header.with-action .btn { width: 100%; }

          .connected-row { flex-direction: column; align-items: stretch; gap: 12px; }
          .connected-row .btn { width: 100%; }

          .form-row { grid-template-columns: 1fr; gap: 0; }

          .chat-layout { flex-direction: column; height: 70vh; height: 70dvh; }
          .chat-sidebar { width: 100%; height: auto; flex: 1; border-right: none; }
          .chat-sidebar-header { display: none; }
          .chat-list { display: block; overflow-y: auto; overflow-x: hidden; padding: 8px; }
          .chat-user-item { flex-direction: row; text-align: left; min-width: 0; padding: 12px 14px; }
          .chat-back-btn { display: flex; }

          .chat-sidebar.hide-on-mobile { display: none; }
          .chat-thread.hide-on-mobile { display: none; }

          .chat-thread { height: 100%; }
          .chat-messages { padding: 16px; }
          .message-bubble { max-width: 82%; }
          .chat-input-area { padding: 12px; }

          .application-header { flex-direction: column; }
          .application-card .btn-success,
          .application-card .btn-danger { flex: 1; }

          .empty-state { padding: 48px 16px; }
        }

        /* ---------- SMALL PHONE (<=380px) ---------- */
        @media (max-width: 380px) {
          .welcome-banner { padding: 20px 16px; }
          .welcome-text h2 { font-size: 1.3rem; }
          .tab-btn { padding: 8px 10px; font-size: 0.78rem; gap: 6px; }
          .tab-btn i { display: none; }
          .job-card, .alumni-card, .profile-form { padding: 14px; }
          .chat-layout { height: 75dvh; }
        }
      `}</style>
    </div>
  )
}