import React, { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'
import jsPDF from 'jspdf'

export default function StudentDashboard() {
  const { user, profile, signOut, updateProfileState } = useAuth()
  const location = useLocation()
  const [activeTab, setActiveTab] = useState('opportunities')
  const [loading, setLoading] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    if (location.state?.tab) {
      setActiveTab(location.state.tab)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }, [location.state])

  // Data states
  const [jobs, setJobs] = useState([])
  const [referrals, setReferrals] = useState([])
  const [connections, setConnections] = useState([])
  const [alumniList, setAlumniList] = useState([])
  const [chatUser, setChatUser] = useState(null)
  const [messages, setMessages] = useState([])
  const [newMessage, setNewMessage] = useState('')

  // Search & Filter
  const [search, setSearch] = useState('')
  const [selectedCompany, setSelectedCompany] = useState('all')
  const [selectedJobType, setSelectedJobType] = useState('all')
  const [alumniSearch, setAlumniSearch] = useState('')
  const [selectedJob, setSelectedJob] = useState(null)
  const [applyModalOpen, setApplyModalOpen] = useState(false)
  const [applicationMessage, setApplicationMessage] = useState('')

  // Resume Builder state
  const [resumeData, setResumeData] = useState({
    fullName: '', jobTitle: '', email: '', phone: '', location: '', summary: '', skills: ''
  })

  // Resume Analyzer state
  const [resumeTextToAnalyze, setResumeTextToAnalyze] = useState('')
  const [analysisResult, setAnalysisResult] = useState(null)
  const [analyzing, setAnalyzing] = useState(false)

  // Digital Academic Locker state
  const [documents, setDocuments] = useState([])
  const [newDocName, setNewDocName] = useState('')
  const [newDocType, setNewDocType] = useState('Transcript')

  // Profile Edit state
  const [profileForm, setProfileForm] = useState({
    first_name: '', last_name: '', headline: '', about: '', skills: '', college_name: '', graduation_year: ''
  })

  useEffect(() => {
    if (profile) {
      setProfileForm({
        first_name: profile.first_name || '',
        last_name: profile.last_name || '',
        headline: profile.headline || '',
        about: profile.about || '',
        skills: profile.skills || '',
        college_name: profile.college_name || '',
        graduation_year: profile.graduation_year || ''
      })
      setResumeData(prev => ({
        ...prev,
        fullName: `${profile.first_name || ''} ${profile.last_name || ''}`.trim(),
        email: user?.email || '',
        skills: profile.skills || ''
      }))
    }
  }, [profile, user])

  useEffect(() => {
    if (!user) return
    fetchJobs(); 
    fetchMyReferrals(); 
    fetchConnections(); 
    fetchAlumni()
  }, [user])

  // ================= REALTIME LISTENERS =================

  // 1. Listen for Friend Request updates (Auto-updates "Pending" to "Chat")
  useEffect(() => {
    if (!user) return

    const channel = supabase
      .channel(`student_connections_${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'friend_requests' },
        (payload) => {
          if (
            payload.new.sender_id === user.id || payload.new.receiver_id === user.id ||
            payload.old?.sender_id === user.id || payload.old?.receiver_id === user.id
          ) {
            fetchConnections()
            if (payload.new?.status === 'accepted') {
              toast.success("Connection request accepted!")
            }
          }
        }
      )
      .subscribe()

    return () => supabase.removeChannel(channel)
  }, [user])

  // 2. Global listener for incoming messages
  useEffect(() => {
    if (!user) return

    const channel = supabase
      .channel(`student_messages_inbox_${user.id}`)
      .on(
        'postgres_changes',
        { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'messages',
          filter: `receiver_id=eq.${user.id}` 
        },
        (payload) => {
          if (chatUser && payload.new.sender_id === chatUser.id) {
            setMessages((prev) => [...prev, payload.new])
          } else {
            toast(`New message from a mentor!`, { icon: '💬' })
          }
        }
      )
      .subscribe()

    return () => supabase.removeChannel(channel)
  }, [user, chatUser])

  // 3. Fetch chat history when clicking a user
  useEffect(() => {
    if (!chatUser || !user) return

    const fetchMessages = async () => {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .or(`and(sender_id.eq.${user.id},receiver_id.eq.${chatUser.id}),and(sender_id.eq.${chatUser.id},receiver_id.eq.${user.id})`)
        .order('created_at', { ascending: true })

      if (error) {
        console.error("Error fetching messages:", error)
      } else if (data) {
        setMessages(data)
      }
    }

    fetchMessages()
  }, [chatUser, user])

  // ================= FETCH FUNCTIONS =================

  const fetchJobs = async () => {
    try {
      const { data } = await supabase
        .from('job_postings')
        .select(`*, alumni:alumni_id (id, first_name, last_name, company, is_verified, trust_score)`)
        .eq('is_verified', true)
        .order('created_at', { ascending: false })
      if (data) setJobs(data)
    } catch (err) { console.error('Error fetching jobs:', err) }
  }

  const fetchMyReferrals = async () => {
    try {
      const { data } = await supabase
        .from('referrals')
        .select(`*, job:job_posting_id (job_title, company_name, location), alumni:alumni_id (first_name, last_name)`)
        .eq('student_id', user.id)
        .order('created_at', { ascending: false })
      if (data) setReferrals(data)
    } catch (err) { console.error('Error fetching referrals:', err) }
  }
  const fetchConnections = async () => {
    try {
      // 1. Fetch raw connection requests
      const { data, error } = await supabase
        .from('friend_requests')
        .select('*')
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)

      if (error) {
        console.error("Supabase Error:", error)
        return
      }

      if (!data || data.length === 0) {
        setConnections([])
        return
      }

      // 2. Fetch all profiles involved
      const allIds = [...new Set(data.flatMap(c => [c.sender_id, c.receiver_id]))]
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, role, company, headline, college_name, skills, avatar_url')
        .in('id', allIds)

      // 3. Manually attach the profiles
      const mappedData = data.map(conn => ({
        ...conn,
        sender: profilesData?.find(p => p.id === conn.sender_id) || null,
        receiver: profilesData?.find(p => p.id === conn.receiver_id) || null
      }))

      setConnections(mappedData)
    } catch (err) {
      console.error('Error fetching connections:', err)
    }
  }

  const fetchAlumni = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'alumni')
        .order('is_verified', { ascending: false })
      if (!error && data) setAlumniList(data)
    } catch (err) { console.error('Error fetching alumni:', err) }
  }

  // ================= HANDLERS =================

  const handleApplyReferral = async (e) => {
    e.preventDefault()
    if (!selectedJob) return
    setLoading(true)
    try {
      const { error } = await supabase.from('referrals').insert({
        job_posting_id: selectedJob.id,
        student_id: user.id,
        alumni_id: selectedJob.alumni_id,
        application_message: applicationMessage,
        status: 'pending'
      })
      if (error) throw error
      toast.success('Referral application submitted!')
      setApplyModalOpen(false)
      setApplicationMessage('')
      fetchMyReferrals()
      setActiveTab('applications')
    } catch (err) {
      toast.error(err.message || 'Failed to submit application.')
    } finally {
      setLoading(false)
    }
  }

  const handleConnect = async (alumniId) => {
    const existing = getConnectionState(alumniId)
    if (existing === 'pending' || existing === 'accepted') return
    try {
      const { error } = await supabase
        .from('friend_requests')
        .upsert({ sender_id: user.id, receiver_id: alumniId, status: 'pending' }, { onConflict: 'sender_id,receiver_id', ignoreDuplicates: false })
      if (error) throw error
      toast.success('Connection request sent!')
      fetchConnections()
    } catch (err) {
      toast.error(err.message || 'Failed to send request.')
    }
  }

  const getConnectionState = (alumniId) => {
    if (!alumniId || !Array.isArray(connections)) return 'none'
    
    const conn = connections.find(c => {
      if (!c) return false
      const sId = c.sender_id || c.sender?.id
      const rId = c.receiver_id || c.receiver?.id
      
      return (
        (sId === user?.id && rId === alumniId) ||
        (rId === user?.id && sId === alumniId)
      )
    })
    
    if (!conn) return 'none'
    return conn.status || 'none'
  }

  const startChatWith = (alumniPerson) => {
    setChatUser(alumniPerson)
    setActiveTab('messages')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleAddDocument = (e) => {
    e.preventDefault()
    if (!newDocName.trim()) return
    const newDoc = {
      id: Date.now(),
      name: newDocName.endsWith('.pdf') ? newDocName : `${newDocName}.pdf`,
      type: newDocType,
      date: new Date().toISOString().split('T')[0],
      status: 'Pending Verification'
    }
    setDocuments([newDoc, ...documents])
    setNewDocName('')
    toast.success('Document uploaded to Academic Locker!')
  }

  const handleSendMessage = async (e) => {
    e.preventDefault()
    if (!newMessage.trim() || !chatUser) return
    const msg = newMessage.trim()
    setNewMessage('')
    try {
      await supabase.from('messages').insert({ sender_id: user.id, receiver_id: chatUser.id, content: msg })
    } catch (err) { toast.error('Failed to send message.') }
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const { error } = await supabase.from('profiles').update(profileForm).eq('id', user.id)
      if (error) throw error
      toast.success('Profile updated!')
      updateProfileState(profileForm)
    } catch (err) { toast.error('Failed to update profile.') } 
    finally { setLoading(false) }
  }

  const exportResumeToPDF = () => {
    try {
      const doc = new jsPDF()
      doc.setFontSize(22); doc.text(resumeData.fullName || 'Student Resume', 20, 25)
      doc.setFontSize(12); doc.text(resumeData.jobTitle || 'Aspiring Software Engineer', 20, 33)
      doc.text(`${resumeData.email} | ${resumeData.phone || 'N/A'} | ${resumeData.location || 'India'}`, 20, 40)
      doc.line(20, 45, 190, 45)
      doc.setFontSize(14); doc.text('Summary', 20, 55)
      doc.setFontSize(10); doc.text(doc.splitTextToSize(resumeData.summary || 'Proactive student seeking career opportunities...', 170), 20, 63)
      doc.setFontSize(14); doc.text('Skills', 20, 90)
      doc.setFontSize(10); doc.text(doc.splitTextToSize(resumeData.skills || 'JavaScript, Python, React, SQL', 170), 20, 98)
      doc.save(`${(resumeData.fullName || 'Resume').replace(/\s+/g, '_')}_ReferralBridge.pdf`)
      toast.success('Resume downloaded!')
    } catch (err) { toast.error('Could not generate PDF.') }
  }

  const handleAnalyzeResume = () => {
    if (!resumeTextToAnalyze.trim()) { toast.error('Please paste resume text!'); return }
    setAnalyzing(true)
    setTimeout(() => {
      const text = resumeTextToAnalyze.toLowerCase()
      const sections = {
        contact: text.includes('email') || text.includes('phone') || text.includes('@'),
        education: text.includes('education') || text.includes('university') || text.includes('degree') || text.includes('btech'),
        experience: text.includes('experience') || text.includes('intern') || text.includes('project') || text.includes('work'),
        skills: text.includes('skill') || text.includes('technologies') || text.includes('languages')
      }
      const keywords = ['javascript', 'python', 'react', 'node', 'sql', 'git', 'docker', 'api', 'aws', 'html', 'css']
      const matched = keywords.filter(k => text.includes(k))
      let score = 30
      if (sections.contact) score += 15
      if (sections.education) score += 15
      if (sections.experience) score += 20
      if (sections.skills) score += 20
      score = Math.min(100, score)
      setAnalysisResult({
        score, matchedKeywords: matched,
        strengths: [sections.education ? 'Identified strong educational foundation.' : null, sections.skills ? 'Structured technical skills detected.' : null, matched.length >= 4 ? `Found ${matched.length} key technical skills.` : null].filter(Boolean),
        suggestions: [!sections.experience ? 'Add a formal projects or experience section.' : null, 'Include measurable impact with numerical results.'].filter(Boolean)
      })
      setAnalyzing(false)
      toast.success('Analysis complete!')
    }, 600)
  }

  // ================= DERIVED STATES =================

  // Fix: Robust mapping to ensure we extract the correct profile object
  const acceptedConnections = connections
    .filter(c => c.status === 'accepted')
    .map(c => {
      const isSenderMe = (c.sender_id === user?.id) || (c.sender?.id === user?.id)
      return isSenderMe ? c.receiver : c.sender
    })
    .filter(Boolean)

  const uniqueCompanies = Array.from(new Set(jobs.map(j => j.company_name).filter(Boolean)))
  const uniqueJobTypes = Array.from(new Set(jobs.map(j => j.job_type).filter(Boolean)))

  const filteredJobs = jobs.filter(j => {
    const matchesSearch = !search || j.job_title?.toLowerCase().includes(search.toLowerCase()) || j.company_name?.toLowerCase().includes(search.toLowerCase()) || j.required_skills?.toLowerCase().includes(search.toLowerCase())
    return matchesSearch && (selectedCompany === 'all' || j.company_name === selectedCompany) && (selectedJobType === 'all' || j.job_type === selectedJobType)
  })

  const filteredAlumni = (Array.isArray(alumniList) ? alumniList : []).filter(al => {
    if (!al) return false
    if (!alumniSearch) return true
    const term = alumniSearch.toLowerCase().trim()
    const name = `${al.first_name || ''} ${al.last_name || ''}`.toLowerCase()
    const company = String(al.company || '').toLowerCase()
    const headline = String(al.headline || '').toLowerCase()
    const skills = typeof al.skills === 'string' ? al.skills.toLowerCase() : Array.isArray(al.skills) ? al.skills.join(' ').toLowerCase() : ''
    return name.includes(term) || company.includes(term) || headline.includes(term) || skills.includes(term)
  })

  // ================= RENDER =================

  return (
    <div className="dashboard-layout">
      
      {/* Mobile Menu Toggle */}
      <button className="mobile-dashboard-toggle" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
        <i className={`fas fa-${mobileMenuOpen ? 'times' : 'bars'}`}></i>
      </button>

      {mobileMenuOpen && <div className="sidebar-overlay active" onClick={() => setMobileMenuOpen(false)} />}

      {/* ================= Sidebar ================= */}
      <aside className={`sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <img src="/logo.png" alt="Logo" onError={(e) => { e.currentTarget.style.display = 'none' }} />
          <span>ReferralBridge</span>
        </div>

        <div className="sidebar-profile">
          <div className="sidebar-avatar">
            <i className="fas fa-user-graduate"></i>
          </div>
          <div className="sidebar-userinfo">
            <h4>{profile?.first_name ? `${profile.first_name} ${profile.last_name || ''}` : 'Student'}</h4>
            <p>{profile?.headline || 'Student'}</p>
          </div>
        </div>

        <nav className="sidebar-nav">
          {[
            { id: 'opportunities', icon: 'fa-briefcase', label: 'Opportunities', badge: jobs.length },
            { id: 'applications', icon: 'fa-paper-plane', label: 'My Applications', badge: referrals.length },
            { id: 'network', icon: 'fa-users', label: 'Alumni Network', badge: alumniList.length },
            { id: 'locker', icon: 'fa-lock', label: 'Academic Locker', badge: documents.length },
            { id: 'builder', icon: 'fa-file-alt', label: 'Resume Builder' },
            { id: 'analyzer', icon: 'fa-search', label: 'Resume Scanner' },
            { id: 'messages', icon: 'fa-envelope', label: 'Messages' },
            { id: 'profile', icon: 'fa-user', label: 'My Profile' },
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
          
          {/* Welcome Banner - White with Blue Corner Gradient */}
          <div className="welcome-banner">
            <div className="welcome-text">
              <div className="welcome-tags">
                <span className="welcome-badge">STUDENT PORTAL</span>
                {profile?.college_name && (
                  <span className="welcome-college">
                    <i className="fas fa-university"></i> {profile.college_name}
                  </span>
                )}
              </div>
              <h2>Hello, {profile?.first_name || 'Student'}! 👋</h2>
              <p>Discover verified career opportunities and get referred directly by college alumni.</p>
            </div>
            
            <div className="welcome-stats">
              <div className="stat-item" onClick={() => setActiveTab('opportunities')}>
                <div className="stat-number">{jobs.length}</div>
                <div className="stat-label">Verified Jobs</div>
              </div>
              <div className="stat-divider" />
              <div className="stat-item" onClick={() => setActiveTab('applications')}>
                <div className="stat-number">{referrals.length}</div>
                <div className="stat-label">Applications</div>
              </div>
              <div className="stat-divider" />
              <div className="stat-item" onClick={() => setActiveTab('network')}>
                <div className="stat-number">{alumniList.length}</div>
                <div className="stat-label">Mentors</div>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="tabs-container">
            {[
              { id: 'opportunities', icon: 'fa-briefcase', label: 'Opportunities', badge: jobs.length },
              { id: 'applications', icon: 'fa-paper-plane', label: 'Applications', badge: referrals.length },
              { id: 'network', icon: 'fa-users', label: 'Alumni Network', badge: alumniList.length },
              { id: 'locker', icon: 'fa-lock', label: 'Locker', badge: documents.length },
              { id: 'builder', icon: 'fa-file-alt', label: 'Resume Builder' },
              { id: 'analyzer', icon: 'fa-chart-line', label: 'ATS Scanner' },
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

          {/* ================= TAB: JOB OPPORTUNITIES ================= */}
          {activeTab === 'opportunities' && (
            <div>
              <div className="search-filters">
                <div className="filter-row">
                  <div className="filter-group flex-2">
                    <label><i className="fas fa-search"></i> Search Opportunities</label>
                    <input type="text" placeholder="Search title, company, or skills..." value={search} onChange={(e) => setSearch(e.target.value)} />
                  </div>
                  <div className="filter-group">
                    <label><i className="fas fa-building"></i> Company</label>
                    <select value={selectedCompany} onChange={(e) => setSelectedCompany(e.target.value)}>
                      <option value="all">All Companies</option>
                      {uniqueCompanies.map((c, i) => <option key={i} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="filter-group">
                    <label><i className="fas fa-clock"></i> Job Type</label>
                    <select value={selectedJobType} onChange={(e) => setSelectedJobType(e.target.value)}>
                      <option value="all">All Types</option>
                      {uniqueJobTypes.map((t, i) => <option key={i} value={t}>{t}</option>)}
                    </select>
                  </div>
                  {(search || selectedCompany !== 'all' || selectedJobType !== 'all') && (
                    <button onClick={() => { setSearch(''); setSelectedCompany('all'); setSelectedJobType('all') }} className="btn btn-outline clear-btn">Clear</button>
                  )}
                </div>
              </div>

              {filteredJobs.length === 0 ? (
                <div className="empty-state">
                  <i className="fas fa-briefcase"></i>
                  <h3>No Job Opportunities Found</h3>
                  <p>There are no job postings matching your current search criteria.</p>
                </div>
              ) : (
                <div className="job-grid">
                  {filteredJobs.map((job) => {
                    const hasApplied = referrals.some(r => r.job_posting_id === job.id)
                    const companyInitial = (job.company_name || 'C').charAt(0).toUpperCase()
                    return (
                      <div key={job.id} className="job-card">
                        <div className="job-header">
                          <div className="company-info">
                            <div className="company-logo-badge">{companyInitial}</div>
                            <div>
                              <div className="job-company">{job.company_name}</div>
                              <h3 className="job-title">{job.job_title}</h3>
                            </div>
                          </div>
                          <span className="badge badge-blue">{job.job_type || 'Full-time'}</span>
                        </div>
                        <div className="alumni-referrer-box">
                          <i className="fas fa-check-circle"></i>
                          <span>Referred by <strong>{job.alumni?.first_name || 'Alumni'} {job.alumni?.last_name || ''}</strong>{job.alumni?.company ? ` (${job.alumni.company})` : ''}</span>
                        </div>
                        <div className="job-meta">
                          <span><i className="fas fa-map-marker-alt"></i> {job.location || 'Remote'}</span>
                          <span><i className="fas fa-shield-alt"></i> Verified Placement</span>
                        </div>
                        <p className="job-description">{job.job_description}</p>
                        <div className="job-skills">
                          {job.required_skills?.split(',').map((s, i) => <span key={i} className="skill-pill">{s.trim()}</span>)}
                        </div>
                        <div className="job-actions">
                          {hasApplied ? (
                            <button className="btn btn-success btn-full" disabled><i className="fas fa-check-circle"></i> Referral Applied</button>
                          ) : (
                            <button onClick={() => { setSelectedJob(job); setApplyModalOpen(true) }} className="btn btn-primary btn-full">
                              <i className="fas fa-paper-plane"></i> Apply for Referral
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* Apply Modal */}
              {applyModalOpen && selectedJob && (
                <div className="modal-overlay" onClick={() => setApplyModalOpen(false)}>
                  <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                    <div className="modal-header">
                      <h3>Apply for Referral</h3>
                      <button className="modal-close" onClick={() => setApplyModalOpen(false)}>&times;</button>
                    </div>
                    <div className="modal-body">
                      <p className="modal-subtitle">Position: <strong>{selectedJob.job_title}</strong> at <strong>{selectedJob.company_name}</strong></p>
                      <form onSubmit={handleApplyReferral}>
                        <div className="form-group">
                          <label>Personal Referral Message / Pitch</label>
                          <textarea rows={4} placeholder="Tell the alumni mentor about your projects, relevant skills, and why you are a great fit..." value={applicationMessage} onChange={(e) => setApplicationMessage(e.target.value)} required />
                        </div>
                        <div className="form-actions">
                          <button type="button" onClick={() => setApplyModalOpen(false)} className="btn btn-outline">Cancel</button>
                          <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Submitting...' : 'Submit Request'}</button>
                        </div>
                      </form>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= TAB: MY APPLICATIONS ================= */}
          {activeTab === 'applications' && (
            <div>
              <div className="section-header">
                <h2>My Referral Applications</h2>
                <p>Track the status of your submitted employee referral requests.</p>
              </div>
              {referrals.length === 0 ? (
                <div className="empty-state">
                  <i className="fas fa-paper-plane"></i>
                  <h3>No Applications Yet</h3>
                  <p>Browse Opportunities to apply for direct referrals from alumni.</p>
                </div>
              ) : (
                <div className="applications-list">
                  {referrals.map((ref) => (
                    <div key={ref.id} className="application-card">
                      <div className="application-header">
                        <div>
                          <h3>{ref.job?.job_title}</h3>
                          <div className="app-company">{ref.job?.company_name}</div>
                          <div className="app-meta">Alumni Mentor: {ref.alumni?.first_name} {ref.alumni?.last_name} • Applied on {new Date(ref.created_at).toLocaleDateString()}</div>
                        </div>
                        <span className={`badge ${ref.status === 'approved' ? 'badge-green' : ref.status === 'rejected' ? 'badge-red' : 'badge-orange'}`}>
                          {ref.status === 'approved' ? 'Accepted' : ref.status === 'rejected' ? 'Rejected' : 'Pending Review'}
                        </span>
                      </div>
                      <div className="app-message-box">
                        <strong>Your Pitch / Note:</strong>
                        <p>{ref.application_message}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ================= TAB: DIGITAL ACADEMIC LOCKER ================= */}
          {activeTab === 'locker' && (
            <div>
              <div className="section-header">
                <h2>Digital Academic Locker 🔒</h2>
                <p>Securely store and access your college credentials, marksheets, and identity proofs.</p>
              </div>
              <div className="locker-upload-box">
                <form onSubmit={handleAddDocument} className="upload-form">
                  <div className="form-group flex-1">
                    <label>Document Title</label>
                    <input type="text" placeholder="e.g. 5th Sem Marksheet, Degree Certificate" value={newDocName} onChange={(e) => setNewDocName(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label>Category</label>
                    <select value={newDocType} onChange={(e) => setNewDocType(e.target.value)}>
                      <option value="Transcript">Transcript</option>
                      <option value="Identification">Identification (ID Card)</option>
                      <option value="Certificate">Certificate</option>
                      <option value="Recommendation">Letter of Rec</option>
                    </select>
                  </div>
                  <button type="submit" className="btn btn-primary"><i className="fas fa-upload"></i> Upload</button>
                </form>
              </div>
              <div className="locker-grid">
                {documents.map((doc) => (
                  <div key={doc.id} className="locker-card">
                    <div className="locker-card-header">
                      <i className="fas fa-file-pdf"></i>
                      <div>
                        <h4>{doc.name}</h4>
                        <span className="badge badge-blue">{doc.type}</span>
                      </div>
                    </div>
                    <div className="locker-card-footer">
                      <span>Added: {doc.date}</span>
                      <span className={doc.status === 'Verified' ? 'status-verified' : 'status-pending'}>
                        <i className={`fas fa-${doc.status === 'Verified' ? 'check-circle' : 'clock'}`}></i> {doc.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================= TAB: ALUMNI NETWORK ================= */}
          {activeTab === 'network' && (
            <div>
              <div className="section-header with-search">
                <div>
                  <h2>Alumni Mentor Network</h2>
                  <p>Connect with institutional graduates for career guidance and referrals.</p>
                </div>
                <div className="search-bar">
                  <i className="fas fa-search"></i>
                  <input type="text" placeholder="Search by name, company, skills..." value={alumniSearch} onChange={(e) => setAlumniSearch(e.target.value)} />
                </div>
              </div>
              {filteredAlumni.length === 0 ? (
                <div className="empty-state">
                  <i className="fas fa-users-slash"></i>
                  <h3>No Alumni Found</h3>
                  <p>No alumni match your search criteria.</p>
                </div>
              ) : (
                <div className="alumni-grid">
                  {filteredAlumni.map((al) => {
                    const connState = getConnectionState(al.id)
                    const skillsList = typeof al.skills === 'string' ? al.skills.split(',').slice(0, 3) : Array.isArray(al.skills) ? al.skills.slice(0, 3) : []
                    return (
                      <div key={al.id} className="alumni-card">
                        <div className="alumni-card-header">
                          <div className="alumni-avatar">{al.first_name?.charAt(0) || <i className="fas fa-user"></i>}</div>
                          <div>
                            <h4>{al.first_name} {al.last_name}</h4>
                            <div className="alumni-role">{al.company || al.headline || 'Alumni Mentor'}</div>
                            {al.college_name && <div className="alumni-college"><i className="fas fa-university"></i> {al.college_name}</div>}
                          </div>
                        </div>
                        <p className="alumni-bio">{al.about ? al.about.slice(0, 110) + (al.about.length > 110 ? '...' : '') : 'Active alumni mentor open for student career networking.'}</p>
                        {skillsList.length > 0 && (
                          <div className="alumni-skills">
                            {skillsList.map((s, i) => <span key={i} className="skill-pill">{String(s).trim()}</span>)}
                          </div>
                        )}
                        <div className="alumni-actions">
                          {connState === 'accepted' ? (
                            <button onClick={() => startChatWith(al)} className="btn btn-success btn-full"><i className="fas fa-comments"></i> Chat</button>
                          ) : connState === 'pending' ? (
                            <button className="btn btn-secondary btn-full" disabled><i className="fas fa-clock"></i> Request Sent</button>
                          ) : (
                            <button onClick={() => handleConnect(al.id)} className="btn btn-primary btn-full"><i className="fas fa-user-plus"></i> Connect</button>
                          )}
                          <Link to={`/profile/${al.id}`} className="btn btn-outline">View</Link>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* ================= TAB: RESUME BUILDER ================= */}
          {activeTab === 'builder' && (
            <div>
              <div className="section-header with-action">
                <div>
                  <h2>Resume Builder</h2>
                  <p>Build and format your standardized professional resume.</p>
                </div>
                <button onClick={exportResumeToPDF} className="btn btn-success"><i className="fas fa-download"></i> Download PDF</button>
              </div>
              <div className="builder-grid">
                <div className="builder-form">
                  <div className="form-group">
                    <label>Full Name</label>
                    <input type="text" value={resumeData.fullName} onChange={(e) => setResumeData({ ...resumeData, fullName: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Target Role / Headline</label>
                    <input type="text" placeholder="e.g. Software Engineer" value={resumeData.jobTitle} onChange={(e) => setResumeData({ ...resumeData, jobTitle: e.target.value })} />
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Email</label>
                      <input type="email" value={resumeData.email} onChange={(e) => setResumeData({ ...resumeData, email: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label>Phone</label>
                      <input type="text" placeholder="Phone number" value={resumeData.phone} onChange={(e) => setResumeData({ ...resumeData, phone: e.target.value })} />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Professional Summary</label>
                    <textarea rows={3} value={resumeData.summary} onChange={(e) => setResumeData({ ...resumeData, summary: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Technical Skills (Comma-separated)</label>
                    <input type="text" value={resumeData.skills} onChange={(e) => setResumeData({ ...resumeData, skills: e.target.value })} />
                  </div>
                </div>
                
                {/* Preview Box */}
                <div className="builder-preview">
                  <div className="preview-header">
                    <h2>{resumeData.fullName || 'Candidate Name'}</h2>
                    <div className="preview-role">{resumeData.jobTitle || 'Aspiring Software Engineer'}</div>
                    <div className="preview-contact">{resumeData.email} • {resumeData.phone || '+91 98765 43210'}</div>
                  </div>
                  <div className="preview-section">
                    <h4>Summary</h4>
                    <p>{resumeData.summary || 'Motivated engineering student with passion for web development and software architecture.'}</p>
                  </div>
                  <div className="preview-section">
                    <h4>Technical Skills</h4>
                    <div className="preview-skills">
                      {(resumeData.skills || 'JavaScript, Python, React, SQL').split(',').map((s, i) => <span key={i} className="skill-tag">{s.trim()}</span>)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB: RESUME ANALYZER ================= */}
          {activeTab === 'analyzer' && (
            <div>
              <div className="section-header">
                <h2>ATS Resume Scanner</h2>
                <p>Analyze your resume for ATS scoring and keyword completeness.</p>
              </div>
              <div className="analyzer-input-box">
                <textarea rows={6} placeholder="Paste raw text of your resume here..." value={resumeTextToAnalyze} onChange={(e) => setResumeTextToAnalyze(e.target.value)} />
                <button onClick={handleAnalyzeResume} className="btn btn-primary" disabled={analyzing}>
                  <i className="fas fa-search"></i> {analyzing ? 'Scanning...' : 'Analyze Resume'}
                </button>
              </div>
              {analysisResult && (
                <div className="analyzer-results">
                  <div className="result-card score-card">
                    <h3>Overall Score</h3>
                    <div className="score-value">{analysisResult.score}<span>/100</span></div>
                    <h4>Keywords Found:</h4>
                    <div className="keywords-list">
                      {analysisResult.matchedKeywords.map((k, i) => <span key={i} className="skill-tag">{k}</span>)}
                    </div>
                  </div>
                  <div className="result-card feedback-card">
                    <h3>Feedback</h3>
                    <div className="feedback-list">
                      {analysisResult.strengths.map((s, i) => <div key={i} className="feedback-success"><i className="fas fa-check-circle"></i> {s}</div>)}
                      {analysisResult.suggestions.map((s, i) => <div key={i} className="feedback-warning"><i className="fas fa-exclamation-circle"></i> {s}</div>)}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= TAB: MESSAGES ================= */}
          {activeTab === 'messages' && (
            <div>
              <div className="section-header">
                <h2>Direct Messages</h2>
                <p>Communicate with your connected alumni mentors.</p>
              </div>
              <div className="chat-layout">
                <div className="chat-sidebar">
                  <div className="chat-sidebar-header">Conversations</div>
                  <div className="chat-list">
                    {acceptedConnections.length === 0 ? (
                      <p className="chat-empty">No connections yet. Connect with alumni in the Alumni Network tab!</p>
                    ) : (
                      acceptedConnections.map((c) => (
                        <div key={c.id} onClick={() => setChatUser(c)} className={`chat-user-item ${chatUser?.id === c.id ? 'active' : ''}`}>
                          <div className="chat-avatar">{c.first_name ? c.first_name[0] : 'U'}</div>
                          <div>
                            <div className="chat-name">{c.first_name} {c.last_name}</div>
                            <div className="chat-company">{c.company || 'Alumni Mentor'}</div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
                <div className="chat-thread">
                  {chatUser ? (
                    <>
                      <div className="chat-thread-header">{chatUser.first_name} {chatUser.last_name}</div>
                      <div className="chat-messages">
                        {messages.map((m) => {
                          const isMe = m.sender_id === user.id
                          return <div key={m.id} className={`message-bubble ${isMe ? 'sent' : 'received'}`}>{m.content}</div>
                        })}
                      </div>
                      <form onSubmit={handleSendMessage} className="chat-input-area">
                        <input type="text" placeholder="Type your message..." value={newMessage} onChange={(e) => setNewMessage(e.target.value)} />
                        <button type="submit" className="btn btn-primary"><i className="fas fa-paper-plane"></i></button>
                      </form>
                    </>
                  ) : (
                    <div className="chat-placeholder">Select a contact on the left to chat</div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB: PROFILE ================= */}
          {activeTab === 'profile' && (
            <div className="profile-container">
              <div className="section-header">
                <h2>Profile Information</h2>
                <p>Manage your account settings and academic bio.</p>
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
                <div className="form-group">
                  <label>Headline</label>
                  <input type="text" placeholder="e.g. Computer Science Student" value={profileForm.headline} onChange={(e) => setProfileForm({ ...profileForm, headline: e.target.value })} />
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>College / University</label>
                    <input type="text" value={profileForm.college_name} onChange={(e) => setProfileForm({ ...profileForm, college_name: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Graduation Year</label>
                    <input type="number" value={profileForm.graduation_year} onChange={(e) => setProfileForm({ ...profileForm, graduation_year: e.target.value })} />
                  </div>
                </div>
                <div className="form-group">
                  <label>Skills (Comma-separated)</label>
                  <input type="text" value={profileForm.skills} onChange={(e) => setProfileForm({ ...profileForm, skills: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>About You</label>
                  <textarea rows={4} value={profileForm.about} onChange={(e) => setProfileForm({ ...profileForm, about: e.target.value })} />
                </div>
                <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Saving...' : 'Save Changes'}</button>
              </form>
            </div>
          )}

        </div>
      </main>

      {/* ================= Scoped Styles ================= */}
      <style>{`
        .dashboard-layout { display: flex; min-height: 100vh; background: #f8fafc; font-family: inherit; }

        /* ---------- Sidebar ---------- */
        .sidebar {
          width: 280px; background: #ffffff; border-right: 1px solid #e2e8f0;
          display: flex; flex-direction: column; position: fixed; inset: 0 auto 0 0; z-index: 100; transition: transform 0.3s ease;
        }
        .sidebar-brand { height: 72px; display: flex; align-items: center; gap: 12px; padding: 0 24px; border-bottom: 1px solid #e2e8f0; }
        .sidebar-brand img { height: 32px; object-fit: contain; }
        .sidebar-brand span { font-size: 1.15rem; font-weight: 800; color: #0f172a; letter-spacing: -0.02em; }
        .sidebar-profile { padding: 24px; display: flex; align-items: center; gap: 14px; border-bottom: 1px solid #e2e8f0; }
        .sidebar-avatar { width: 42px; height: 42px; border-radius: 12px; background: #eef2ff; color: #4361ee; display: flex; align-items: center; justify-content: center; font-size: 1.1rem; }
        .sidebar-userinfo h4 { margin: 0; font-size: 0.95rem; font-weight: 700; color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 170px; }
        .sidebar-userinfo p { margin: 2px 0 0; font-size: 0.78rem; color: #64748b; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 170px; }
        .sidebar-nav { flex: 1; padding: 20px 16px; display: flex; flex-direction: column; gap: 4px; overflow-y: auto; }
        .nav-item { display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-radius: 10px; background: transparent; border: none; color: #64748b; font-size: 0.92rem; font-weight: 600; cursor: pointer; transition: all 0.2s; width: 100%; text-align: left; }
        .nav-item:hover { background: #f1f5f9; color: #0f172a; }
        .nav-item.active { background: #eef2ff; color: #4361ee; }
        .nav-item i { font-size: 1.05rem; width: 20px; text-align: center; }
        .nav-badge { margin-left: auto; background: #ef4444; color: #fff; font-size: 0.72rem; font-weight: 700; padding: 2px 8px; border-radius: 999px; }
        .sidebar-footer { padding: 20px; border-top: 1px solid #e2e8f0; }
        .logout-btn { display: flex; align-items: center; gap: 10px; width: 100%; padding: 12px 16px; border-radius: 10px; background: #f8fafc; border: 1px solid #e2e8f0; color: #64748b; font-weight: 600; font-family: inherit; cursor: pointer; transition: all 0.2s; }
        .logout-btn:hover { background: #fee2e2; color: #dc2626; border-color: #fecaca; }

        /* ---------- Main ---------- */
        .dashboard-main { flex: 1; margin-left: 280px; padding: 32px 40px; min-width: 0; }
        .dashboard-content { max-width: 1200px; margin: 0 auto; }

        /* Welcome Banner - White with Blue Corner Gradient */
        .welcome-banner {
          background: #ffffff;
          background-image: radial-gradient(circle at 100% 0%, #eff6ff 0%, transparent 60%);
          border: 1px solid #e2e8f0;
          border-radius: 20px; padding: 40px; display: flex; justify-content: space-between; align-items: center;
          flex-wrap: wrap; gap: 30px; margin-bottom: 32px; color: #0f172a; position: relative; overflow: hidden;
          box-shadow: 0 4px 12px rgba(15,23,42,0.03);
        }
        .welcome-tags { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; flex-wrap: wrap; }
        .welcome-badge { background: #eff6ff; color: #4361ee; padding: 4px 12px; border-radius: 20px; font-size: 0.75rem; font-weight: 700; letter-spacing: 0.05em; border: 1px solid #bfdbfe; }
        .welcome-college { font-size: 0.85rem; color: #64748b; display: flex; align-items: center; gap: 6px; }
        .welcome-text h2 { font-size: 1.85rem; font-weight: 800; margin: 0 0 8px; color: #0f172a; letter-spacing: -0.02em; }
        .welcome-text p { margin: 0; color: #475569; font-size: 0.96rem; max-width: 480px; }
        
        .welcome-stats { display: flex; align-items: center; gap: 24px; background: #f8fafc; padding: 20px 32px; border-radius: 16px; border: 1px solid #e2e8f0; }
        .stat-item { text-align: center; cursor: pointer; transition: transform 0.2s; }
        .stat-item:hover { transform: translateY(-2px); }
        .stat-number { font-size: 1.6rem; font-weight: 800; line-height: 1.1; color: #0f172a; }
        .stat-label { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; margin-top: 4px; font-weight: 600; }
        .stat-divider { width: 1px; height: 40px; background: #e2e8f0; }

        /* Tabs */
        .tabs-container { display: flex; gap: 8px; border-bottom: 1px solid #e2e8f0; margin-bottom: 28px; overflow-x: auto; padding-bottom: 1px; }
        .tab-btn { display: inline-flex; align-items: center; gap: 8px; padding: 12px 20px; background: transparent; border: none; border-bottom: 2px solid transparent; color: #64748b; font-size: 0.92rem; font-weight: 600; font-family: inherit; cursor: pointer; transition: all 0.2s; white-space: nowrap; }
        .tab-btn:hover { color: #0f172a; }
        .tab-btn.active { color: #4361ee; border-bottom-color: #4361ee; }
        .tab-badge { background: #f1f5f9; color: #475569; padding: 2px 8px; border-radius: 999px; font-size: 0.75rem; }
        .tab-btn.active .tab-badge { background: #eef2ff; color: #4361ee; }

        /* Section Headers */
        .section-header { margin-bottom: 24px; }
        .section-header h2 { font-size: 1.4rem; font-weight: 800; color: #0f172a; margin: 0 0 4px; letter-spacing: -0.02em; }
        .section-header p { color: #64748b; font-size: 0.92rem; margin: 0; }
        .section-header.with-search, .section-header.with-action { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px; }

        /* Search & Filters */
        .search-filters { background: #fff; padding: 20px; border-radius: 16px; border: 1px solid #e2e8f0; margin-bottom: 24px; }
        .filter-row { display: flex; gap: 16px; flex-wrap: wrap; align-items: flex-end; }
        .filter-group { display: flex; flex-direction: column; gap: 6px; min-width: 180px; }
        .filter-group.flex-2 { flex: 2; }
        .filter-group label { font-size: 0.8rem; font-weight: 600; color: #475569; display: flex; align-items: center; gap: 6px; }
        .filter-group label i { color: #4361ee; }
        .filter-group input, .filter-group select { padding: 10px 14px; border: 1px solid #cbd5e1; border-radius: 10px; font-size: 0.9rem; font-family: inherit; background: #f8fafc; transition: all 0.2s; }
        .filter-group input:focus, .filter-group select:focus { outline: none; background: #fff; border-color: #4361ee; box-shadow: 0 0 0 3px rgba(67, 97, 238, 0.1); }
        .clear-btn { height: 42px; padding: 0 16px; background: #f1f5f9; border-color: transparent; }

        /* Empty State */
        .empty-state { text-align: center; padding: 64px 20px; background: #fff; border-radius: 16px; border: 1px dashed #cbd5e1; }
        .empty-state i { font-size: 2.5rem; color: #94a3b8; margin-bottom: 16px; }
        .empty-state h3 { font-size: 1.1rem; font-weight: 700; color: #0f172a; margin: 0 0 8px; }
        .empty-state p { color: #64748b; font-size: 0.9rem; margin: 0; }

        /* Job Grid */
        .job-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 20px; }
        .job-card { background: #fff; border-radius: 16px; border: 1px solid #e2e8f0; padding: 24px; display: flex; flex-direction: column; transition: transform 0.2s, box-shadow 0.2s; }
        .job-card:hover { transform: translateY(-3px); box-shadow: 0 12px 24px -10px rgba(15,23,42,0.1); }
        .job-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 16px; }
        .company-info { display: flex; gap: 14px; align-items: center; }
        .company-logo-badge { width: 44px; height: 44px; border-radius: 12px; background: #eef2ff; color: #4361ee; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 1.2rem; }
        .job-company { font-size: 0.82rem; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 2px; }
        .job-title { font-size: 1.15rem; font-weight: 700; color: #0f172a; margin: 0; }
        .alumni-referrer-box { display: flex; align-items: center; gap: 8px; background: #f0fdf4; border: 1px solid #bbf7d0; padding: 10px 14px; border-radius: 10px; font-size: 0.85rem; color: #166534; margin-bottom: 16px; }
        .alumni-referrer-box i { color: #10b981; }
        .job-meta { display: flex; gap: 16px; flex-wrap: wrap; font-size: 0.82rem; color: #64748b; margin-bottom: 16px; }
        .job-meta i { color: #4361ee; margin-right: 4px; }
        .job-description { font-size: 0.9rem; color: #475569; line-height: 1.6; margin-bottom: 16px; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
        .job-skills { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 20px; }
        .skill-pill { background: #f1f5f9; color: #334155; padding: 4px 10px; border-radius: 6px; font-size: 0.78rem; font-weight: 600; }
        .job-actions { margin-top: auto; }

        /* Buttons */
        .btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 10px 18px; font-size: 0.88rem; font-weight: 600; font-family: inherit; border-radius: 10px; border: 1px solid transparent; cursor: pointer; transition: all 0.2s; text-decoration: none; }
        .btn-full { width: 100%; }
        .btn-primary { background: #4361ee; color: #fff; box-shadow: 0 4px 12px -4px rgba(67,97,238,0.4); }
        .btn-primary:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 8px 16px -4px rgba(67,97,238,0.5); }
        .btn-success { background: #10b981; color: #fff; }
        .btn-success:hover:not(:disabled) { background: #059669; }
        .btn-secondary { background: #f1f5f9; color: #475569; }
        .btn-outline { background: #fff; border-color: #cbd5e1; color: #0f172a; }
        .btn-outline:hover { background: #f8fafc; border-color: #94a3b8; }
        .btn:disabled { opacity: 0.6; cursor: not-allowed; }

        /* Badges */
        .badge { display: inline-flex; padding: 4px 10px; border-radius: 999px; font-size: 0.75rem; font-weight: 700; text-transform: capitalize; letter-spacing: 0.02em; }
        .badge-blue { background: #e0e7ff; color: #4338ca; }
        .badge-green { background: #dcfce7; color: #15803d; }
        .badge-red { background: #fee2e2; color: #b91c1c; }
        .badge-orange { background: #ffedd5; color: #c2410c; }

        /* Applications */
        .applications-list { display: flex; flex-direction: column; gap: 16px; }
        .application-card { background: #fff; border-radius: 16px; border: 1px solid #e2e8f0; padding: 24px; }
        .application-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 16px; }
        .application-header h3 { font-size: 1.2rem; font-weight: 700; color: #0f172a; margin: 0 0 4px; }
        .app-company { color: #4361ee; font-weight: 600; font-size: 0.95rem; }
        .app-meta { color: #64748b; font-size: 0.85rem; margin-top: 4px; }
        .app-message-box { background: #f8fafc; padding: 16px; border-radius: 10px; border: 1px solid #f1f5f9; }
        .app-message-box strong { font-size: 0.85rem; color: #1f2937; display: block; margin-bottom: 6px; }
        .app-message-box p { margin: 0; font-size: 0.9rem; color: #475569; line-height: 1.5; }

        /* Locker */
        .locker-upload-box { background: #fff; border: 2px dashed #cbd5e1; border-radius: 16px; padding: 24px; margin-bottom: 24px; }
        .upload-form { display: flex; gap: 16px; flex-wrap: wrap; align-items: flex-end; }
        .upload-form .form-group { margin-bottom: 0; flex: 1; min-width: 200px; }
        .locker-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 20px; }
        .locker-card { background: #fff; border-radius: 16px; border: 1px solid #e2e8f0; padding: 20px; border-left: 4px solid #4361ee; }
        .locker-card-header { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
        .locker-card-header i { font-size: 2rem; color: #ef4444; }
        .locker-card-header h4 { font-size: 1rem; font-weight: 600; color: #0f172a; margin: 0 0 6px; }
        .locker-card-footer { display: flex; justify-content: space-between; font-size: 0.82rem; color: #64748b; }
        .status-verified { color: #10b981; font-weight: 600; }
        .status-pending { color: #d97706; font-weight: 600; }

        /* Alumni */
        .search-bar { position: relative; display: flex; align-items: center; width: 320px; max-width: 100%; }
        .search-bar i { position: absolute; left: 14px; color: #94a3b8; }
        .search-bar input { width: 100%; padding: 10px 14px 10px 40px; border: 1px solid #e2e8f0; border-radius: 10px; font-size: 0.9rem; font-family: inherit; transition: all 0.2s; }
        .search-bar input:focus { outline: none; border-color: #4361ee; box-shadow: 0 0 0 3px rgba(67, 97, 238, 0.1); }
        .alumni-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 20px; }
        .alumni-card { background: #fff; border-radius: 16px; border: 1px solid #e2e8f0; padding: 24px; display: flex; flex-direction: column; }
        .alumni-card-header { display: flex; align-items: center; gap: 16px; margin-bottom: 16px; }
        .alumni-avatar { width: 52px; height: 52px; border-radius: 50%; background: #eef2ff; color: #4361ee; display: flex; align-items: center; justify-content: center; font-size: 1.3rem; font-weight: 700; flex-shrink: 0; }
        .alumni-card-header h4 { font-size: 1.1rem; font-weight: 700; color: #0f172a; margin: 0 0 2px; }
        .alumni-role { color: #4361ee; font-weight: 600; font-size: 0.85rem; }
        .alumni-college { color: #64748b; font-size: 0.78rem; margin-top: 4px; }
        .alumni-college i { margin-right: 4px; }
        .alumni-bio { font-size: 0.88rem; color: #4b5563; line-height: 1.5; margin-bottom: 16px; flex: 1; }
        .alumni-skills { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 20px; }
        .alumni-actions { display: flex; gap: 10px; margin-top: auto; }

        /* Resume Builder */
        .builder-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; align-items: start; }
        .builder-form { background: #fff; border-radius: 16px; border: 1px solid #e2e8f0; padding: 28px; }
        .builder-preview { background: #fff; border-radius: 16px; border: 1px solid #e2e8f0; padding: 32px; box-shadow: 0 4px 12px rgba(0,0,0,0.03); }
        .preview-header { border-bottom: 2px solid #4361ee; padding-bottom: 16px; margin-bottom: 20px; }
        .preview-header h2 { font-size: 1.6rem; font-weight: 800; color: #0f172a; margin: 0 0 4px; }
        .preview-role { color: #4361ee; font-weight: 600; font-size: 1rem; }
        .preview-contact { font-size: 0.85rem; color: #64748b; margin-top: 8px; }
        .preview-section { margin-bottom: 20px; }
        .preview-section h4 { font-size: 0.9rem; font-weight: 700; color: #1f2937; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 10px; text-transform: uppercase; letter-spacing: 0.05em; }
        .preview-section p { font-size: 0.88rem; color: #475569; line-height: 1.6; margin: 0; }
        .preview-skills { display: flex; flex-wrap: wrap; gap: 6px; }
        .skill-tag { background: #f1f5f9; color: #334155; padding: 4px 10px; border-radius: 6px; font-size: 0.78rem; font-weight: 600; }

        /* Analyzer */
        .analyzer-input-box { background: #fff; border-radius: 16px; border: 1px solid #e2e8f0; padding: 24px; margin-bottom: 24px; }
        .analyzer-input-box textarea { width: 100%; padding: 14px; border: 1px solid #cbd5e1; border-radius: 10px; font-family: inherit; font-size: 0.92rem; margin-bottom: 16px; transition: all 0.2s; }
        .analyzer-input-box textarea:focus { outline: none; border-color: #4361ee; box-shadow: 0 0 0 3px rgba(67, 97, 238, 0.1); }
        .analyzer-results { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
        .result-card { background: #fff; border-radius: 16px; border: 1px solid #e2e8f0; padding: 28px; }
        .score-card { text-align: center; }
        .score-value { font-size: 3.5rem; font-weight: 800; color: #4361ee; line-height: 1; margin: 16px 0; }
        .score-value span { font-size: 1.2rem; color: #94a3b8; }
        .keywords-list { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-top: 16px; }
        .feedback-list { display: flex; flex-direction: column; gap: 12px; margin-top: 16px; }
        .feedback-success { color: #10b981; font-size: 0.92rem; font-weight: 500; display: flex; gap: 8px; }
        .feedback-warning { color: #ef4444; font-size: 0.92rem; font-weight: 500; display: flex; gap: 8px; }

        /* Messages */
        .chat-layout { display: flex; height: 600px; background: #fff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; }
        .chat-sidebar { width: 320px; border-right: 1px solid #e2e8f0; display: flex; flex-direction: column; background: #f8fafc; }
        .chat-sidebar-header { padding: 20px; border-bottom: 1px solid #e2e8f0; font-weight: 700; color: #0f172a; background: #fff; }
        .chat-list { flex: 1; overflow-y: auto; padding: 8px; }
        .chat-user-item { display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-radius: 10px; cursor: pointer; transition: background 0.2s; }
        .chat-user-item:hover { background: #f1f5f9; }
        .chat-user-item.active { background: #eef2ff; }
        .chat-avatar { width: 40px; height: 40px; border-radius: 50%; background: #4361ee; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 1rem; }
        .chat-name { font-weight: 600; font-size: 0.9rem; color: #0f172a; }
        .chat-company { font-size: 0.75rem; color: #64748b; }
        .chat-empty { padding: 20px; text-align: center; font-size: 0.85rem; color: #64748b; }
        
        .chat-thread { flex: 1; display: flex; flex-direction: column; background: #fff; }
        .chat-thread-header { padding: 20px; border-bottom: 1px solid #e2e8f0; font-weight: 700; color: #0f172a; }
        .chat-messages { flex: 1; padding: 24px; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; background: #f8fafc; }
        .message-bubble { max-width: 70%; padding: 12px 16px; border-radius: 14px; font-size: 0.92rem; line-height: 1.5; }
        .message-bubble.sent { background: #4361ee; color: #fff; align-self: flex-end; border-bottom-right-radius: 4px; }
        .message-bubble.received { background: #fff; color: #0f172a; align-self: flex-start; border: 1px solid #e2e8f0; border-bottom-left-radius: 4px; }
        .chat-input-area { padding: 16px 20px; border-top: 1px solid #e2e8f0; display: flex; gap: 12px; background: #fff; }
        .chat-input-area input { flex: 1; padding: 12px 16px; border: 1px solid #cbd5e1; border-radius: 10px; font-family: inherit; font-size: 0.92rem; }
        .chat-input-area input:focus { outline: none; border-color: #4361ee; box-shadow: 0 0 0 3px rgba(67, 97, 238, 0.1); }
        .chat-placeholder { display: flex; align-items: center; justify-content: center; height: 100%; color: #94a3b8; font-size: 0.95rem; }

        /* Modals & Forms */
        .modal-overlay { position: fixed; inset: 0; background: rgba(15, 23, 42, 0.5); backdrop-filter: blur(4px); z-index: 1000; display: flex; align-items: center; justify-content: center; padding: 20px; animation: fadeIn 0.2s ease; }
        .modal-content { background: #fff; width: 100%; max-width: 520px; border-radius: 20px; box-shadow: 0 24px 48px -12px rgba(0,0,0,0.2); overflow: hidden; animation: slideUp 0.3s ease; }
        .modal-header { padding: 24px 28px; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; }
        .modal-header h3 { margin: 0; font-size: 1.2rem; font-weight: 700; color: #0f172a; }
        .modal-close { background: #f1f5f9; border: none; width: 32px; height: 32px; border-radius: 50%; color: #64748b; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: all 0.2s; }
        .modal-close:hover { background: #fee2e2; color: #ef4444; }
        .modal-body { padding: 28px; }
        .modal-subtitle { margin: 0 0 20px; font-size: 0.95rem; color: #475569; }
        
        .form-group { margin-bottom: 20px; }
        .form-group label { display: block; font-size: 0.85rem; font-weight: 600; color: #334155; margin-bottom: 8px; }
        .form-group input, .form-group textarea, .form-group select { width: 100%; padding: 12px 16px; border: 1px solid #cbd5e1; border-radius: 10px; font-size: 0.92rem; font-family: inherit; color: #0f172a; background: #f8fafc; transition: all 0.2s; }
        .form-group input:focus, .form-group textarea:focus, .form-group select:focus { outline: none; background: #fff; border-color: #4361ee; box-shadow: 0 0 0 4px rgba(67, 97, 238, 0.1); }
        .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .form-actions { display: flex; justify-content: flex-end; gap: 12px; margin-top: 24px; }

        .profile-container { max-width: 700px; }
        .profile-form { background: #fff; border-radius: 16px; border: 1px solid #e2e8f0; padding: 32px; }

        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }

        /* Mobile */
        .mobile-dashboard-toggle { display: none; position: fixed; bottom: 24px; right: 24px; width: 56px; height: 56px; border-radius: 50%; background: #0f172a; color: #fff; border: none; font-size: 1.2rem; box-shadow: 0 8px 24px rgba(0,0,0,0.2); z-index: 200; cursor: pointer; }
        .sidebar-overlay { display: none; position: fixed; inset: 0; background: rgba(15, 23, 42, 0.4); backdrop-filter: blur(2px); z-index: 99; }

        @media (max-width: 1024px) {
          .sidebar { transform: translateX(-100%); }
          .sidebar.mobile-open { transform: translateX(0); }
          .dashboard-main { margin-left: 0; padding: 24px 20px; }
          .mobile-dashboard-toggle { display: flex; align-items: center; justify-content: center; }
          .sidebar-overlay { display: block; }
          .welcome-banner { padding: 30px; }
          .welcome-stats { width: 100%; justify-content: space-between; }
          .builder-grid, .analyzer-results { grid-template-columns: 1fr; }
          .chat-sidebar { width: 260px; }
        }

        @media (max-width: 768px) {
          .tabs-container { gap: 4px; }
          .tab-btn { padding: 10px 14px; font-size: 0.85rem; }
          .job-grid, .alumni-grid, .locker-grid { grid-template-columns: 1fr; }
          .welcome-stats { flex-direction: column; gap: 16px; }
          .stat-divider { width: 80%; height: 1px; }
          .chat-layout { flex-direction: column; height: 700px; }
          .chat-sidebar { width: 100%; height: 200px; border-right: none; border-bottom: 1px solid #e2e8f0; }
          .chat-list { display: flex; overflow-x: auto; overflow-y: hidden; padding: 10px; }
          .chat-user-item { flex-direction: column; text-align: center; min-width: 100px; padding: 10px; }
          .form-row { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  )
}