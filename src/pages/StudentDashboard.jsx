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

  // Lock body scroll when mobile menu open
  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [mobileMenuOpen])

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
  const [selectedFile, setSelectedFile] = useState(null) 
  
  // Locker Security state
  const [isLockerUnlocked, setIsLockerUnlocked] = useState(false)
  const [hasSetPasscode, setHasSetPasscode] = useState(false)
  const [inputPasscode, setInputPasscode] = useState('')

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
    fetchAlumni();
    fetchDocuments(); // <-- Added
  }, [user])

  // ================= REALTIME LISTENERS =================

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
      const { data: jobsData, error: jobsError } = await supabase
        .from('job_postings')
        .select('*') 
        .order('created_at', { ascending: false })

      if (jobsError) throw jobsError
      if (!jobsData || jobsData.length === 0) {
        setJobs([])
        return
      }

      const alumniIds = [...new Set(jobsData.map(j => j.alumni_id))]
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, company, is_verified, trust_score')
        .in('id', alumniIds)

      if (profilesError) throw profilesError

      const mappedJobs = jobsData.map(job => ({
        ...job,
        alumni: profilesData?.find(p => p.id === job.alumni_id) || null
      }))

      setJobs(mappedJobs)
    } catch (err) { 
      console.error('Error fetching jobs:', err) 
      toast.error('Failed to load jobs.')
    }
  }

  const fetchMyReferrals = async () => {
    try {
      const { data: refs, error: refError } = await supabase
        .from('referrals')
        .select('*')
        .eq('student_id', user.id)
        .order('created_at', { ascending: false })

      if (refError) throw refError

      if (!refs || refs.length === 0) {
        setReferrals([])
        return
      }

      const jobIds = [...new Set(refs.map(r => r.job_posting_id).filter(Boolean))]
      const alumniIds = [...new Set(refs.map(r => r.alumni_id).filter(Boolean))]

      let jobsData = []
      if (jobIds.length > 0) {
        const { data } = await supabase.from('job_postings').select('id, job_title, company_name, location').in('id', jobIds)
        jobsData = data || []
      }

      let alumniData = []
      if (alumniIds.length > 0) {
        const { data } = await supabase.from('profiles').select('id, first_name, last_name').in('id', alumniIds)
        alumniData = data || []
      }

      const mappedReferrals = refs.map(ref => ({
        ...ref,
        job: jobsData.find(j => String(j.id) === String(ref.job_posting_id)) || null,
        alumni: alumniData.find(a => String(a.id) === String(ref.alumni_id)) || null
      }))

      setReferrals(mappedReferrals)
    } catch (err) { 
      console.error('Error fetching referrals:', err) 
      toast.error('Failed to load applications.')
    }
  }

  const fetchConnections = async () => {
    try {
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

      const allIds = [...new Set(data.flatMap(c => [c.sender_id, c.receiver_id]))]
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, role, company, headline, college_name, skills, avatar_url')
        .in('id', allIds)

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

  const fetchDocuments = async () => {
    try {
      const { data, error } = await supabase
        .from('documents')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
      
      if (error) throw error
      setDocuments(data || [])
    } catch (err) {
      console.error('Error fetching documents:', err)
    }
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
    setMobileMenuOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // ---- Locker Handlers ----
  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      setSelectedFile(file)
      if (!newDocName) {
        setNewDocName(file.name.replace(/\.[^/.]+$/, ""))
      }
    }
  }

  const handleAddDocument = async (e) => {
    e.preventDefault()
    if (!newDocName.trim() || !selectedFile) {
      toast.error("Please select a file and provide a title.")
      return
    }
    
    setLoading(true)
    try {
      const { error } = await supabase.from('documents').insert({
        user_id: user.id,
        name: newDocName.endsWith('.pdf') ? newDocName : `${newDocName}.pdf`,
        file_type: selectedFile.type,
        category: newDocType
      })

      if (error) throw error
      
      toast.success('Document securely uploaded to Locker!')
      setNewDocName('')
      setSelectedFile(null)
      const fileInput = document.getElementById('locker-file-input')
      if (fileInput) fileInput.value = ''
      
      fetchDocuments()
    } catch (err) {
      toast.error('Failed to upload document.')
    } finally {
      setLoading(false)
    }
  }

  const handleLockerAuth = (e) => {
    e.preventDefault()
    if (inputPasscode.length < 4) {
      toast.error("Passcode must be at least 4 digits.")
      return
    }
    
    if (!hasSetPasscode) {
      localStorage.setItem(`locker_pass_${user.id}`, inputPasscode)
      setHasSetPasscode(true)
      setIsLockerUnlocked(true)
      toast.success("Locker Passcode Set Successfully!")
    } else {
      const savedPass = localStorage.getItem(`locker_pass_${user.id}`)
      if (inputPasscode === savedPass) {
        setIsLockerUnlocked(true)
        toast.success("Locker Unlocked!")
      } else {
        toast.error("Incorrect Passcode!")
      }
    }
    setInputPasscode('')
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

  const tabs = [
    { id: 'opportunities', icon: 'fa-briefcase', label: 'Opportunities', badge: jobs.length },
    { id: 'applications', icon: 'fa-paper-plane', label: 'Applications', badge: referrals.length },
    { id: 'network', icon: 'fa-users', label: 'Alumni Network', badge: alumniList.length },
    { id: 'locker', icon: 'fa-lock', label: 'Locker', badge: documents.length },
    { id: 'builder', icon: 'fa-file-alt', label: 'Resume Builder' },
    { id: 'analyzer', icon: 'fa-chart-line', label: 'ATS Scanner' },
    { id: 'messages', icon: 'fa-comments', label: 'Messages' },
    { id: 'profile', icon: 'fa-user-edit', label: 'Profile' },
  ]

  const handleTabChange = (id) => {
    setActiveTab(id)
    setMobileMenuOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
    
    // Check if a passcode is already set
    if (id === 'locker' && !isLockerUnlocked) {
      const savedPass = localStorage.getItem(`locker_pass_${user.id}`)
      setHasSetPasscode(!!savedPass)
    }
  }

  // ================= RENDER =================

  return (
    <div className="dashboard-layout">

      {/* ===== Mobile Top App Bar ===== */}
      <header className="mobile-appbar">
        <button className="mobile-menu-btn" onClick={() => setMobileMenuOpen(true)} aria-label="Open menu">
          <i className="fas fa-bars"></i>
        </button>
        <div className="mobile-appbar-brand">
          <img src="/logo.png" alt="" onError={(e) => { e.currentTarget.style.display = 'none' }} />
          <span>ReferralBridge</span>
        </div>
        <div className="mobile-appbar-avatar">
          <i className="fas fa-user-graduate"></i>
        </div>
      </header>

      {/* ===== Overlay ===== */}
      {mobileMenuOpen && (
        <div className="sidebar-overlay active" onClick={() => setMobileMenuOpen(false)} />
      )}

      {/* ===== Sidebar ===== */}
      <aside className={`sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <img src="/logo.png" alt="Logo" onError={(e) => { e.currentTarget.style.display = 'none' }} />
          <span>ReferralBridge</span>
          <button className="sidebar-close-btn" onClick={() => setMobileMenuOpen(false)} aria-label="Close menu">
            <i className="fas fa-times"></i>
          </button>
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
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`nav-item ${activeTab === tab.id ? 'active' : ''}`}
            >
              <i className={`fas ${tab.icon}`}></i>
              <span>{tab.label}</span>
              {tab.badge > 0 && <span className="nav-badge">{tab.badge}</span>}
            </button>
          ))}
        </nav>

        {/* Logout always visible - sticky footer */}
        <div className="sidebar-footer">
          <button onClick={signOut} className="logout-btn">
            <i className="fas fa-sign-out-alt"></i>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* ===== Main ===== */}
      <main className="dashboard-main">
        <div className="dashboard-content">

          {/* Welcome Banner */}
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
              <div className="stat-item" onClick={() => handleTabChange('opportunities')}>
                <div className="stat-number">{jobs.length}</div>
                <div className="stat-label">Verified Jobs</div>
              </div>
              <div className="stat-divider" />
              <div className="stat-item" onClick={() => handleTabChange('applications')}>
                <div className="stat-number">{referrals.length}</div>
                <div className="stat-label">Applications</div>
              </div>
              <div className="stat-divider" />
              <div className="stat-item" onClick={() => handleTabChange('network')}>
                <div className="stat-number">{alumniList.length}</div>
                <div className="stat-label">Mentors</div>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="tabs-container">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
              >
                <i className={`fas ${tab.icon}`}></i> {tab.label}
                {tab.badge > 0 && <span className="tab-badge">{tab.badge}</span>}
              </button>
            ))}
          </div>

          {/* ================= TAB: OPPORTUNITIES ================= */}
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
                    const myReferral = referrals.find(r => 
                      String(r.job_posting_id) === String(job.id) || 
                      String(r.job?.id) === String(job.id)
                    )
                    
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
                          {!myReferral ? (
                            <button onClick={() => { setSelectedJob(job); setApplyModalOpen(true) }} className="btn btn-primary btn-full">
                              <i className="fas fa-paper-plane"></i> Apply for Referral
                            </button>
                          ) : myReferral.status === 'approved' ? (
                            <button className="btn btn-success btn-full" disabled>
                              <i className="fas fa-check-circle"></i> Accepted by Alumni
                            </button>
                          ) : myReferral.status === 'rejected' ? (
                            <button className="btn btn-danger btn-full" disabled>
                              <i className="fas fa-times-circle"></i> Rejected
                            </button>
                          ) : (
                            <button className="btn btn-warning btn-full" disabled style={{ background: '#f59e0b', color: '#fff', border: 'none' }}>
                              <i className="fas fa-clock"></i> Pending Review
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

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

          {/* ================= TAB: APPLICATIONS ================= */}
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

          {/* ================= TAB: LOCKER ================= */}
          {activeTab === 'locker' && (
            <div>
              <div className="section-header">
                <h2>Digital Academic Locker 🔒</h2>
                <p>Securely store and access your college credentials, marksheets, and identity proofs.</p>
              </div>

              {!isLockerUnlocked ? (
                /* LOCK SCREEN */
                <div className="locker-auth-box" style={{ maxWidth: '400px', margin: '0 auto', textAlign: 'center', padding: '40px 20px', background: '#fff', borderRadius: '16px', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '3rem', color: '#4361ee', marginBottom: '16px' }}>
                    <i className="fas fa-shield-alt"></i>
                  </div>
                  <h3 style={{ fontSize: '1.3rem', marginBottom: '8px', color: '#0f172a' }}>
                    {hasSetPasscode ? 'Locker is Locked' : 'Setup Locker Passcode'}
                  </h3>
                  <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '24px' }}>
                    {hasSetPasscode 
                      ? 'Enter your 4-digit passcode to access your documents.' 
                      : 'Create a secure 4-digit passcode to protect your academic documents.'}
                  </p>
                  
                  <form onSubmit={handleLockerAuth}>
                    <input 
                      type="password" 
                      maxLength={4}
                      placeholder="••••" 
                      value={inputPasscode}
                      onChange={(e) => setInputPasscode(e.target.value.replace(/\D/g, ''))}
                      style={{ width: '140px', textAlign: 'center', fontSize: '1.5rem', letterSpacing: '8px', padding: '12px', borderRadius: '12px', border: '2px solid #e2e8f0', margin: '0 auto 20px', display: 'block' }}
                    />
                    <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                      {hasSetPasscode ? 'Unlock Locker' : 'Set Passcode & Unlock'}
                    </button>
                  </form>
                </div>
              ) : (
                /* UNLOCKED CONTENT */
                <>
                  <div className="locker-upload-box">
                    <form onSubmit={handleAddDocument} className="upload-form">
                      
                      <div className="form-group flex-1" style={{ flex: 2 }}>
                        <label>Document Title</label>
                        <input type="text" placeholder="e.g. 5th Sem Marksheet" value={newDocName} onChange={(e) => setNewDocName(e.target.value)} required />
                      </div>

                      <div className="form-group flex-1">
                        <label>Upload File (PDF / Image)</label>
                        <input 
                          type="file" 
                          id="locker-file-input"
                          accept=".pdf,.png,.jpg,.jpeg"
                          onChange={handleFileChange} 
                          required 
                          style={{ padding: '8px' }}
                        />
                      </div>

                      <div className="form-group">
                        <label>Category</label>
                        <select value={newDocType} onChange={(e) => setNewDocType(e.target.value)}>
                          <option value="Transcript">Transcript</option>
                          <option value="Identification">Identification</option>
                          <option value="Certificate">Certificate</option>
                          <option value="Recommendation">Letter of Rec</option>
                        </select>
                      </div>

                      <button type="submit" className="btn btn-primary" disabled={loading}>
                        <i className="fas fa-upload"></i> {loading ? 'Uploading...' : 'Save'}
                      </button>
                    </form>
                  </div>

                  <div className="locker-grid">
                    {documents.length === 0 ? (
                      <div className="empty-state" style={{ gridColumn: '1 / -1' }}>
                        <i className="fas fa-folder-open"></i>
                        <h3>Locker is Empty</h3>
                        <p>Upload your first document using the form above.</p>
                      </div>
                    ) : (
                      documents.map((doc) => (
                        <div key={doc.id} className="locker-card">
                          <div className="locker-card-header">
                            <i className="fas fa-file-pdf"></i>
                            <div>
                              <h4>{doc.name}</h4>
                              <span className="badge badge-blue">{doc.category}</span>
                            </div>
                          </div>
                          <div className="locker-card-footer">
                            <span>Added: {new Date(doc.created_at).toLocaleDateString()}</span>
                            <span className="status-verified">
                              <i className="fas fa-lock"></i> Secured
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* ================= TAB: NETWORK ================= */}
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

          {/* ================= TAB: ANALYZER ================= */}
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
        .dashboard-layout {
          display: flex;
          min-height: 100vh;
          background: #f8fafc;
          font-family: inherit;
        }

        /* ==========================================================
           SIDEBAR (desktop)
           ========================================================== */
        .sidebar {
          width: 280px;
          background: #ffffff;
          border-right: 1px solid #e2e8f0;
          display: flex;
          flex-direction: column;
          position: fixed;
          top: 0;
          bottom: 0;
          left: 0;
          z-index: 100;
          transition: transform 0.3s ease;
        }
        .sidebar-brand {
          height: 72px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 0 24px;
          border-bottom: 1px solid #e2e8f0;
        }
        .sidebar-brand img { height: 32px; object-fit: contain; }
        .sidebar-brand span {
          font-size: 1.15rem;
          font-weight: 800;
          color: #0f172a;
          letter-spacing: -0.02em;
        }
        .sidebar-close-btn {
          display: none;
          margin-left: auto;
          width: 36px;
          height: 36px;
          border-radius: 8px;
          border: none;
          background: #f1f5f9;
          color: #475569;
          font-size: 1rem;
          cursor: pointer;
          align-items: center;
          justify-content: center;
        }
        .sidebar-profile {
          padding: 20px 24px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          gap: 14px;
          border-bottom: 1px solid #e2e8f0;
        }
        .sidebar-avatar {
          width: 42px;
          height: 42px;
          border-radius: 12px;
          background: #eef2ff;
          color: #4361ee;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.1rem;
          flex-shrink: 0;
        }
        .sidebar-userinfo { min-width: 0; }
        .sidebar-userinfo h4 {
          margin: 0;
          font-size: 0.95rem;
          font-weight: 700;
          color: #0f172a;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .sidebar-userinfo p {
          margin: 2px 0 0;
          font-size: 0.78rem;
          color: #64748b;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .sidebar-nav {
          flex: 1 1 auto;
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 4px;
          overflow-y: auto;
          -webkit-overflow-scrolling: touch;
          overscroll-behavior: contain;
        }
        .nav-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 16px;
          border-radius: 10px;
          background: transparent;
          border: none;
          color: #64748b;
          font-size: 0.92rem;
          font-weight: 600;
          font-family: inherit;
          cursor: pointer;
          transition: background 0.2s, color 0.2s;
          width: 100%;
          text-align: left;
          flex-shrink: 0;
        }
        .nav-item:hover { background: #f1f5f9; color: #0f172a; }
        .nav-item.active { background: #eef2ff; color: #4361ee; }
        .nav-item i { font-size: 1.05rem; width: 20px; text-align: center; flex-shrink: 0; }
        .nav-badge {
          margin-left: auto;
          background: #ef4444;
          color: #fff;
          font-size: 0.72rem;
          font-weight: 700;
          padding: 2px 8px;
          border-radius: 999px;
          flex-shrink: 0;
        }
        .sidebar-footer {
          flex-shrink: 0;
          padding: 16px;
          border-top: 1px solid #e2e8f0;
          background: #fff;
          padding-bottom: calc(16px + env(safe-area-inset-bottom, 0px));
        }
        .logout-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          width: 100%;
          padding: 12px 16px;
          border-radius: 10px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          color: #64748b;
          font-weight: 600;
          font-size: 0.92rem;
          font-family: inherit;
          cursor: pointer;
          transition: all 0.2s;
        }
        .logout-btn:hover { background: #fee2e2; color: #dc2626; border-color: #fecaca; }

        /* ==========================================================
           MAIN
           ========================================================== */
        .dashboard-main {
          flex: 1;
          margin-left: 280px;
          padding: 32px 40px;
          min-width: 0;
          width: 100%;
        }
        .dashboard-content { max-width: 1200px; margin: 0 auto; }

        /* ==========================================================
           MOBILE APP BAR (hidden on desktop)
           ========================================================== */
        .mobile-appbar { display: none; }

        /* ==========================================================
           WELCOME BANNER
           ========================================================== */
        .welcome-banner {
          background: #ffffff;
          background-image: radial-gradient(circle at 100% 0%, #eff6ff 0%, transparent 60%);
          border: 1px solid #e2e8f0;
          border-radius: 20px;
          padding: 32px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 24px;
          margin-bottom: 28px;
          color: #0f172a;
          position: relative;
          overflow: hidden;
          box-shadow: 0 4px 12px rgba(15, 23, 42, 0.03);
        }
        .welcome-tags { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; flex-wrap: wrap; }
        .welcome-badge {
          background: #eff6ff;
          color: #4361ee;
          padding: 4px 12px;
          border-radius: 20px;
          font-size: 0.75rem;
          font-weight: 700;
          letter-spacing: 0.05em;
          border: 1px solid #bfdbfe;
        }
        .welcome-college { font-size: 0.85rem; color: #64748b; display: flex; align-items: center; gap: 6px; }
        .welcome-text { min-width: 0; }
        .welcome-text h2 {
          font-size: 1.85rem;
          font-weight: 800;
          margin: 0 0 8px;
          color: #0f172a;
          letter-spacing: -0.02em;
          word-break: break-word;
        }
        .welcome-text p { margin: 0; color: #475569; font-size: 0.96rem; max-width: 480px; }
        .welcome-stats {
          display: flex;
          align-items: center;
          gap: 24px;
          background: #f8fafc;
          padding: 20px 28px;
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          flex-wrap: wrap;
        }
        .stat-item { text-align: center; cursor: pointer; transition: transform 0.2s; }
        .stat-item:hover { transform: translateY(-2px); }
        .stat-number { font-size: 1.6rem; font-weight: 800; line-height: 1.1; color: #0f172a; }
        .stat-label {
          font-size: 0.75rem;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #64748b;
          margin-top: 4px;
          font-weight: 600;
        }
        .stat-divider { width: 1px; height: 40px; background: #e2e8f0; }

        /* ==========================================================
           TABS
           ========================================================== */
        .tabs-container {
          display: flex;
          gap: 6px;
          border-bottom: 1px solid #e2e8f0;
          margin-bottom: 24px;
          overflow-x: auto;
          padding-bottom: 1px;
          -webkit-overflow-scrolling: touch;
          scrollbar-width: none;
        }
        .tabs-container::-webkit-scrollbar { display: none; }
        .tab-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 12px 18px;
          background: transparent;
          border: none;
          border-bottom: 2px solid transparent;
          color: #64748b;
          font-size: 0.9rem;
          font-weight: 600;
          font-family: inherit;
          cursor: pointer;
          transition: color 0.2s, border-color 0.2s;
          white-space: nowrap;
          flex-shrink: 0;
        }
        .tab-btn:hover { color: #0f172a; }
        .tab-btn.active { color: #4361ee; border-bottom-color: #4361ee; }
        .tab-badge {
          background: #f1f5f9;
          color: #475569;
          padding: 2px 8px;
          border-radius: 999px;
          font-size: 0.72rem;
        }
        .tab-btn.active .tab-badge { background: #eef2ff; color: #4361ee; }

        /* ==========================================================
           SECTION HEADERS
           ========================================================== */
        .section-header { margin-bottom: 20px; }
        .section-header h2 {
          font-size: 1.35rem;
          font-weight: 800;
          color: #0f172a;
          margin: 0 0 4px;
          letter-spacing: -0.02em;
        }
        .section-header p { color: #64748b; font-size: 0.9rem; margin: 0; }
        .section-header.with-search,
        .section-header.with-action {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          flex-wrap: wrap;
          gap: 16px;
        }

        /* ==========================================================
           FILTERS
           ========================================================== */
        .search-filters {
          background: #fff;
          padding: 18px;
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          margin-bottom: 20px;
        }
        .filter-row { display: flex; gap: 14px; flex-wrap: wrap; align-items: flex-end; }
        .filter-group { display: flex; flex-direction: column; gap: 6px; min-width: 160px; flex: 1; }
        .filter-group.flex-2 { flex: 2; min-width: 220px; }
        .filter-group label {
          font-size: 0.8rem;
          font-weight: 600;
          color: #475569;
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .filter-group label i { color: #4361ee; }
        .filter-group input,
        .filter-group select {
          padding: 10px 14px;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          font-size: 0.9rem;
          font-family: inherit;
          background: #f8fafc;
          transition: all 0.2s;
          width: 100%;
        }
        .filter-group input:focus,
        .filter-group select:focus {
          outline: none;
          background: #fff;
          border-color: #4361ee;
          box-shadow: 0 0 0 3px rgba(67, 97, 238, 0.1);
        }
        .clear-btn { height: 42px; padding: 0 16px; background: #f1f5f9; border-color: transparent; }

        /* ==========================================================
           EMPTY
           ========================================================== */
        .empty-state {
          text-align: center;
          padding: 56px 20px;
          background: #fff;
          border-radius: 16px;
          border: 1px dashed #cbd5e1;
        }
        .empty-state i { font-size: 2.5rem; color: #94a3b8; margin-bottom: 14px; }
        .empty-state h3 { font-size: 1.05rem; font-weight: 700; color: #0f172a; margin: 0 0 8px; }
        .empty-state p { color: #64748b; font-size: 0.88rem; margin: 0; }

        /* ==========================================================
           JOB GRID
           ========================================================== */
        .job-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
          gap: 18px;
        }
        .job-card {
          background: #fff;
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          padding: 22px;
          display: flex;
          flex-direction: column;
          transition: transform 0.2s, box-shadow 0.2s;
          min-width: 0;
        }
        .job-card:hover { transform: translateY(-3px); box-shadow: 0 12px 24px -10px rgba(15, 23, 42, 0.1); }
        .job-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 14px; flex-wrap: wrap; }
        .company-info { display: flex; gap: 12px; align-items: center; min-width: 0; }
        .company-logo-badge {
          width: 44px;
          height: 44px;
          border-radius: 12px;
          background: #eef2ff;
          color: #4361ee;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 800;
          font-size: 1.2rem;
          flex-shrink: 0;
        }
        .job-company {
          font-size: 0.78rem;
          font-weight: 600;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          margin-bottom: 2px;
        }
        .job-title { font-size: 1.05rem; font-weight: 700; color: #0f172a; margin: 0; word-break: break-word; }
        .alumni-referrer-box {
          display: flex;
          align-items: center;
          gap: 8px;
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
          padding: 10px 14px;
          border-radius: 10px;
          font-size: 0.83rem;
          color: #166534;
          margin-bottom: 14px;
          word-break: break-word;
        }
        .alumni-referrer-box i { color: #10b981; flex-shrink: 0; }
        .job-meta {
          display: flex;
          gap: 14px;
          flex-wrap: wrap;
          font-size: 0.8rem;
          color: #64748b;
          margin-bottom: 14px;
        }
        .job-meta i { color: #4361ee; margin-right: 4px; }
        .job-description {
          font-size: 0.88rem;
          color: #475569;
          line-height: 1.6;
          margin-bottom: 14px;
          display: -webkit-box;
          -webkit-line-clamp: 3;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .job-skills { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 18px; }
        .skill-pill {
          background: #f1f5f9;
          color: #334155;
          padding: 4px 10px;
          border-radius: 6px;
          font-size: 0.76rem;
          font-weight: 600;
        }
        .job-actions { margin-top: auto; }

        /* ==========================================================
           BUTTONS
           ========================================================== */
        .btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 10px 18px;
          font-size: 0.86rem;
          font-weight: 600;
          font-family: inherit;
          border-radius: 10px;
          border: 1px solid transparent;
          cursor: pointer;
          transition: all 0.2s;
          text-decoration: none;
          white-space: nowrap;
        }
        .btn-full { width: 100%; }
        .btn-primary { background: #4361ee; color: #fff; box-shadow: 0 4px 12px -4px rgba(67, 97, 238, 0.4); }
        .btn-primary:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 8px 16px -4px rgba(67, 97, 238, 0.5); }
        .btn-success { background: #10b981; color: #fff; }
        .btn-success:hover:not(:disabled) { background: #059669; }
        .btn-danger { background: #ef4444; color: #fff; }
        .btn-danger:hover:not(:disabled) { background: #dc2626; }
        .btn-secondary { background: #f1f5f9; color: #475569; }
        .btn-outline { background: #fff; border-color: #cbd5e1; color: #0f172a; }
        .btn-outline:hover { background: #f8fafc; border-color: #94a3b8; }
        .btn:disabled { opacity: 0.85; cursor: not-allowed; }

        /* ==========================================================
           BADGES
           ========================================================== */
        .badge {
          display: inline-flex;
          padding: 4px 10px;
          border-radius: 999px;
          font-size: 0.72rem;
          font-weight: 700;
          text-transform: capitalize;
          letter-spacing: 0.02em;
          white-space: nowrap;
        }
        .badge-blue { background: #e0e7ff; color: #4338ca; }
        .badge-green { background: #dcfce7; color: #15803d; }
        .badge-red { background: #fee2e2; color: #b91c1c; }
        .badge-orange { background: #ffedd5; color: #c2410c; }

        /* ==========================================================
           APPLICATIONS
           ========================================================== */
        .applications-list { display: flex; flex-direction: column; gap: 14px; }
        .application-card {
          background: #fff;
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          padding: 22px;
        }
        .application-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 14px;
          margin-bottom: 14px;
          flex-wrap: wrap;
        }
        .application-header h3 { font-size: 1.1rem; font-weight: 700; color: #0f172a; margin: 0 0 4px; word-break: break-word; }
        .app-company { color: #4361ee; font-weight: 600; font-size: 0.9rem; }
        .app-meta { color: #64748b; font-size: 0.82rem; margin-top: 4px; word-break: break-word; }
        .app-message-box { background: #f8fafc; padding: 14px; border-radius: 10px; border: 1px solid #f1f5f9; }
        .app-message-box strong { font-size: 0.83rem; color: #1f2937; display: block; margin-bottom: 6px; }
        .app-message-box p { margin: 0; font-size: 0.88rem; color: #475569; line-height: 1.5; word-break: break-word; }

        /* ==========================================================
           LOCKER
           ========================================================== */
        .locker-upload-box {
          background: #fff;
          border: 2px dashed #cbd5e1;
          border-radius: 16px;
          padding: 20px;
          margin-bottom: 20px;
        }
        .upload-form { display: flex; gap: 14px; flex-wrap: wrap; align-items: flex-end; }
        .upload-form .form-group { margin-bottom: 0; flex: 1; min-width: 180px; }
        .locker-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
          gap: 18px;
        }
        .locker-card {
          background: #fff;
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          padding: 20px;
          border-left: 4px solid #4361ee;
        }
        .locker-card-header { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
        .locker-card-header i { font-size: 1.8rem; color: #ef4444; flex-shrink: 0; }
        .locker-card-header h4 { font-size: 0.95rem; font-weight: 600; color: #0f172a; margin: 0 0 6px; word-break: break-word; }
        .locker-card-footer {
          display: flex;
          justify-content: space-between;
          font-size: 0.8rem;
          color: #64748b;
          gap: 8px;
          flex-wrap: wrap;
        }
        .status-verified { color: #10b981; font-weight: 600; }
        .status-pending { color: #d97706; font-weight: 600; }

        /* ==========================================================
           ALUMNI
           ========================================================== */
        .search-bar {
          position: relative;
          display: flex;
          align-items: center;
          width: 320px;
          max-width: 100%;
        }
        .search-bar i { position: absolute; left: 14px; color: #94a3b8; pointer-events: none; }
        .search-bar input {
          width: 100%;
          padding: 10px 14px 10px 40px;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          font-size: 0.9rem;
          font-family: inherit;
          transition: all 0.2s;
        }
        .search-bar input:focus {
          outline: none;
          border-color: #4361ee;
          box-shadow: 0 0 0 3px rgba(67, 97, 238, 0.1);
        }
        .alumni-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
          gap: 18px;
        }
        .alumni-card {
          background: #fff;
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          padding: 22px;
          display: flex;
          flex-direction: column;
          min-width: 0;
        }
        .alumni-card-header { display: flex; align-items: center; gap: 14px; margin-bottom: 14px; }
        .alumni-avatar {
          width: 50px;
          height: 50px;
          border-radius: 50%;
          background: #eef2ff;
          color: #4361ee;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.25rem;
          font-weight: 700;
          flex-shrink: 0;
        }
        .alumni-card-header h4 { font-size: 1rem; font-weight: 700; color: #0f172a; margin: 0 0 2px; word-break: break-word; }
        .alumni-role { color: #4361ee; font-weight: 600; font-size: 0.82rem; word-break: break-word; }
        .alumni-college { color: #64748b; font-size: 0.76rem; margin-top: 4px; word-break: break-word; }
        .alumni-college i { margin-right: 4px; }
        .alumni-bio { font-size: 0.86rem; color: #4b5563; line-height: 1.5; margin-bottom: 14px; flex: 1; word-break: break-word; }
        .alumni-skills { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 18px; }
        .alumni-actions { display: flex; gap: 10px; margin-top: auto; }

        /* ==========================================================
           RESUME BUILDER
           ========================================================== */
        .builder-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 22px;
          align-items: start;
        }
        .builder-form {
          background: #fff;
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          padding: 24px;
        }
        .builder-preview {
          background: #fff;
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          padding: 28px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.03);
        }
        .preview-header { border-bottom: 2px solid #4361ee; padding-bottom: 16px; margin-bottom: 20px; }
        .preview-header h2 { font-size: 1.5rem; font-weight: 800; color: #0f172a; margin: 0 0 4px; word-break: break-word; }
        .preview-role { color: #4361ee; font-weight: 600; font-size: 0.95rem; }
        .preview-contact { font-size: 0.82rem; color: #64748b; margin-top: 8px; word-break: break-word; }
        .preview-section { margin-bottom: 20px; }
        .preview-section h4 {
          font-size: 0.85rem;
          font-weight: 700;
          color: #1f2937;
          border-bottom: 1px solid #e2e8f0;
          padding-bottom: 6px;
          margin-bottom: 10px;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .preview-section p { font-size: 0.86rem; color: #475569; line-height: 1.6; margin: 0; word-break: break-word; }
        .preview-skills { display: flex; flex-wrap: wrap; gap: 6px; }
        .skill-tag {
          background: #f1f5f9;
          color: #334155;
          padding: 4px 10px;
          border-radius: 6px;
          font-size: 0.76rem;
          font-weight: 600;
        }

        /* ==========================================================
           ANALYZER
           ========================================================== */
        .analyzer-input-box {
          background: #fff;
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          padding: 22px;
          margin-bottom: 22px;
        }
        .analyzer-input-box textarea {
          width: 100%;
          padding: 14px;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          font-family: inherit;
          font-size: 0.9rem;
          margin-bottom: 14px;
          transition: all 0.2s;
          resize: vertical;
        }
        .analyzer-input-box textarea:focus {
          outline: none;
          border-color: #4361ee;
          box-shadow: 0 0 0 3px rgba(67, 97, 238, 0.1);
        }
        .analyzer-results {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 22px;
        }
        .result-card {
          background: #fff;
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          padding: 24px;
        }
        .score-card { text-align: center; }
        .score-value { font-size: 3.2rem; font-weight: 800; color: #4361ee; line-height: 1; margin: 14px 0; }
        .score-value span { font-size: 1.1rem; color: #94a3b8; }
        .keywords-list { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-top: 14px; }
        .feedback-list { display: flex; flex-direction: column; gap: 10px; margin-top: 14px; }
        .feedback-success { color: #10b981; font-size: 0.9rem; font-weight: 500; display: flex; gap: 8px; word-break: break-word; }
        .feedback-warning { color: #ef4444; font-size: 0.9rem; font-weight: 500; display: flex; gap: 8px; word-break: break-word; }

        /* ==========================================================
           MESSAGES
           ========================================================== */
        .chat-layout {
          display: flex;
          height: 600px;
          background: #fff;
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          overflow: hidden;
        }
        .chat-sidebar {
          width: 300px;
          flex-shrink: 0;
          border-right: 1px solid #e2e8f0;
          display: flex;
          flex-direction: column;
          background: #f8fafc;
        }
        .chat-sidebar-header {
          padding: 18px;
          border-bottom: 1px solid #e2e8f0;
          font-weight: 700;
          color: #0f172a;
          background: #fff;
          flex-shrink: 0;
        }
        .chat-list { flex: 1; overflow-y: auto; padding: 8px; }
        .chat-user-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px;
          border-radius: 10px;
          cursor: pointer;
          transition: background 0.2s;
        }
        .chat-user-item:hover { background: #f1f5f9; }
        .chat-user-item.active { background: #eef2ff; }
        .chat-avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: #4361ee;
          color: #fff;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 700;
          font-size: 1rem;
          flex-shrink: 0;
        }
        .chat-name { font-weight: 600; font-size: 0.88rem; color: #0f172a; word-break: break-word; }
        .chat-company { font-size: 0.74rem; color: #64748b; word-break: break-word; }
        .chat-empty { padding: 20px; text-align: center; font-size: 0.84rem; color: #64748b; }
        .chat-thread { flex: 1; display: flex; flex-direction: column; background: #fff; min-width: 0; }
        .chat-thread-header {
          padding: 18px;
          border-bottom: 1px solid #e2e8f0;
          font-weight: 700;
          color: #0f172a;
          flex-shrink: 0;
          word-break: break-word;
        }
        .chat-messages {
          flex: 1;
          padding: 20px;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 10px;
          background: #f8fafc;
        }
        .message-bubble {
          max-width: 70%;
          padding: 10px 14px;
          border-radius: 14px;
          font-size: 0.9rem;
          line-height: 1.5;
          word-break: break-word;
        }
        .message-bubble.sent {
          background: #4361ee;
          color: #fff;
          align-self: flex-end;
          border-bottom-right-radius: 4px;
        }
        .message-bubble.received {
          background: #fff;
          color: #0f172a;
          align-self: flex-start;
          border: 1px solid #e2e8f0;
          border-bottom-left-radius: 4px;
        }
        .chat-input-area {
          padding: 14px 18px;
          border-top: 1px solid #e2e8f0;
          display: flex;
          gap: 10px;
          background: #fff;
          flex-shrink: 0;
        }
        .chat-input-area input {
          flex: 1;
          min-width: 0;
          padding: 12px 14px;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          font-family: inherit;
          font-size: 0.9rem;
        }
        .chat-input-area input:focus {
          outline: none;
          border-color: #4361ee;
          box-shadow: 0 0 0 3px rgba(67, 97, 238, 0.1);
        }
        .chat-placeholder {
          display: flex;
          align-items: center;
          justify-content: center;
          height: 100%;
          color: #94a3b8;
          font-size: 0.92rem;
          padding: 20px;
          text-align: center;
        }

        /* ==========================================================
           MODALS & FORMS
           ========================================================== */
        .modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.5);
          backdrop-filter: blur(4px);
          z-index: 1000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
          animation: fadeIn 0.2s ease;
        }
        .modal-content {
          background: #fff;
          width: 100%;
          max-width: 520px;
          border-radius: 20px;
          box-shadow: 0 24px 48px -12px rgba(0,0,0,0.2);
          overflow: hidden;
          animation: slideUp 0.3s ease;
          max-height: 90vh;
          display: flex;
          flex-direction: column;
        }
        .modal-header {
          padding: 20px 24px;
          border-bottom: 1px solid #e2e8f0;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-shrink: 0;
        }
        .modal-header h3 { margin: 0; font-size: 1.1rem; font-weight: 700; color: #0f172a; }
        .modal-close {
          background: #f1f5f9;
          border: none;
          width: 32px;
          height: 32px;
          border-radius: 50%;
          color: #64748b;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s;
          flex-shrink: 0;
          font-size: 1.1rem;
        }
        .modal-close:hover { background: #fee2e2; color: #ef4444; }
        .modal-body { padding: 24px; overflow-y: auto; }
        .modal-subtitle { margin: 0 0 20px; font-size: 0.92rem; color: #475569; word-break: break-word; }

        .form-group { margin-bottom: 18px; }
        .form-group label {
          display: block;
          font-size: 0.84rem;
          font-weight: 600;
          color: #334155;
          margin-bottom: 8px;
        }
        .form-group input,
        .form-group textarea,
        .form-group select {
          width: 100%;
          padding: 11px 14px;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          font-size: 0.9rem;
          font-family: inherit;
          color: #0f172a;
          background: #f8fafc;
          transition: all 0.2s;
        }
        .form-group input:focus,
        .form-group textarea:focus,
        .form-group select:focus {
          outline: none;
          background: #fff;
          border-color: #4361ee;
          box-shadow: 0 0 0 4px rgba(67, 97, 238, 0.1);
        }
        .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .form-actions {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          margin-top: 20px;
          flex-wrap: wrap;
        }

        .profile-container { max-width: 700px; }
        .profile-form {
          background: #fff;
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          padding: 28px;
        }

        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }

        /* Overlay */
        .sidebar-overlay {
          display: none;
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.45);
          backdrop-filter: blur(2px);
          z-index: 99;
        }

        /* ==========================================================
           RESPONSIVE — Tablet (<=1024px)
           ========================================================== */
        @media (max-width: 1024px) {
          .dashboard-main {
            margin-left: 0;
            padding: 24px 20px;
            padding-top: 88px; /* space for fixed mobile app bar */
          }

          /* ----- Mobile top app bar ----- */
          .mobile-appbar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            height: 64px;
            background: #ffffff;
            border-bottom: 1px solid #e2e8f0;
            padding: 0 16px;
            padding-top: env(safe-area-inset-top, 0px);
            z-index: 150;
            box-shadow: 0 2px 8px rgba(15,23,42,0.04);
          }
          .mobile-menu-btn {
            width: 40px;
            height: 40px;
            border-radius: 10px;
            background: #f1f5f9;
            border: none;
            color: #0f172a;
            font-size: 1rem;
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            flex-shrink: 0;
          }
          .mobile-appbar-brand {
            display: flex;
            align-items: center;
            gap: 8px;
            flex: 1;
            min-width: 0;
          }
          .mobile-appbar-brand img { height: 26px; object-fit: contain; }
          .mobile-appbar-brand span {
            font-size: 1rem;
            font-weight: 800;
            color: #0f172a;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .mobile-appbar-avatar {
            width: 38px;
            height: 38px;
            border-radius: 50%;
            background: #eef2ff;
            color: #4361ee;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 1rem;
            flex-shrink: 0;
          }

          /* ----- Sidebar becomes off-canvas drawer ----- */
          .sidebar {
            transform: translateX(-100%);
            width: min(86vw, 320px);
            z-index: 200;
            box-shadow: 4px 0 24px rgba(15,23,42,0.15);
          }
          .sidebar.mobile-open { transform: translateX(0); }
          .sidebar-close-btn { display: flex; }

          .sidebar-overlay { display: block; }

          /* ----- Welcome banner ----- */
          .welcome-banner { padding: 24px; gap: 20px; }
          .welcome-text h2 { font-size: 1.5rem; }
          .welcome-stats {
            width: 100%;
            justify-content: space-around;
            gap: 12px;
            padding: 16px 12px;
          }
          .stat-number { font-size: 1.35rem; }
          .stat-label { font-size: 0.7rem; }

          /* ----- Layouts collapse ----- */
          .builder-grid,
          .analyzer-results { grid-template-columns: 1fr; }

          /* ----- Section header stacks ----- */
          .section-header.with-search,
          .section-header.with-action {
            align-items: stretch;
            flex-direction: column;
            gap: 12px;
          }
          .search-bar { width: 100%; }

          /* ----- Forms ----- */
          .form-row { grid-template-columns: 1fr; gap: 0; }

          /* ----- Chat ----- */
          .chat-layout { height: 600px; }
          .chat-sidebar { width: 260px; }
        }

        /* ==========================================================
           RESPONSIVE — Mobile (<=768px)
           ========================================================== */
        @media (max-width: 768px) {
          .dashboard-main { padding: 16px 14px; padding-top: 84px; }

          /* Banner */
          .welcome-banner { padding: 20px; border-radius: 16px; }
          .welcome-text h2 { font-size: 1.3rem; }
          .welcome-text p { font-size: 0.88rem; }
          .welcome-stats { flex-direction: column; gap: 10px; padding: 14px; }
          .stat-divider { width: 100%; height: 1px; }
          .stat-item { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 4px 0; }
          .stat-number { font-size: 1.2rem; }
          .stat-label { margin-top: 0; }

          /* Tabs */
          .tabs-container { gap: 2px; margin-bottom: 18px; }
          .tab-btn { padding: 10px 12px; font-size: 0.82rem; }
          .tab-badge { font-size: 0.68rem; padding: 1px 6px; }

          /* Grids collapse to single column */
          .job-grid,
          .alumni-grid,
          .locker-grid { grid-template-columns: 1fr; }

          /* Filter row stacks */
          .filter-row { flex-direction: column; align-items: stretch; }
          .filter-group,
          .filter-group.flex-2 { min-width: 0; width: 100%; }
          .clear-btn { width: 100%; }

          /* Cards */
          .job-card,
          .application-card,
          .alumni-card,
          .result-card,
          .builder-form,
          .builder-preview { padding: 18px; }
          .job-header { gap: 10px; }
          .application-header { flex-direction: column; align-items: flex-start; }

          /* Upload form */
          .upload-form { flex-direction: column; align-items: stretch; }
          .upload-form .form-group { width: 100%; }

          /* Chat stacks vertically */
          .chat-layout {
            flex-direction: column;
            height: auto;
            min-height: 0;
          }
          .chat-sidebar {
            width: 100%;
            height: auto;
            max-height: 220px;
            border-right: none;
            border-bottom: 1px solid #e2e8f0;
          }
          .chat-list {
            display: flex;
            overflow-x: auto;
            overflow-y: hidden;
            gap: 8px;
            padding: 10px;
            -webkit-overflow-scrolling: touch;
          }
          .chat-user-item {
            flex-direction: column;
            text-align: center;
            min-width: 84px;
            max-width: 84px;
            padding: 8px 6px;
            gap: 6px;
          }
          .chat-avatar { width: 36px; height: 36px; font-size: 0.9rem; }
          .chat-name { font-size: 0.75rem; width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .chat-company { font-size: 0.68rem; width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .chat-thread { min-height: 360px; }
          .chat-messages { padding: 14px; }
          .message-bubble { max-width: 85%; font-size: 0.86rem; }

          /* Modal full width margins */
          .modal-content { border-radius: 16px; max-height: 92vh; }
          .modal-header { padding: 16px 18px; }
          .modal-body { padding: 18px; }
          .form-actions { flex-direction: column-reverse; }
          .form-actions .btn { width: 100%; }

          /* Profile form */
          .profile-form { padding: 18px; }

          /* Resume builder preview smaller */
          .preview-header h2 { font-size: 1.25rem; }
          .score-value { font-size: 2.6rem; }
        }

        /* ==========================================================
           RESPONSIVE — Small phones (<=380px)
           ========================================================== */
        @media (max-width: 380px) {
          .dashboard-main { padding: 12px 10px; padding-top: 80px; }
          .welcome-text h2 { font-size: 1.15rem; }
          .tabs-container { gap: 0; }
          .tab-btn { padding: 9px 10px; font-size: 0.78rem; }
          .tab-btn i { display: none; }
          .btn { padding: 9px 14px; font-size: 0.82rem; }
          .alumni-actions { flex-direction: column; }
          .alumni-actions .btn { width: 100%; }
        }
      `}</style>
    </div>
  )
}