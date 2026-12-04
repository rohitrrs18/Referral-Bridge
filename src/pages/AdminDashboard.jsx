import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import toast from 'react-hot-toast'

export default function AdminDashboard() {
  const { user, signOut } = useAuth()
  const [activeTab, setActiveTab] = useState('verification')
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  // Real Database Data States
  const [unverifiedAlumni, setUnverifiedAlumni] = useState([])
  const [unverifiedJobs, setUnverifiedJobs] = useState([])
  const [allUsers, setAllUsers] = useState([])

  // User Directory Filters
  const [userSearch, setUserSearch] = useState('')
  const [userRoleFilter, setUserRoleFilter] = useState('all')

  // Modal State for viewing profiles
  const [selectedProfile, setSelectedProfile] = useState(null)

  useEffect(() => {
    fetchAdminData()
  }, [])

  const fetchAdminData = async () => {
    setRefreshing(true)
    try {
      // 1. Fetch Unverified Alumni
      const { data: alumni, error: aErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'alumni')
        .eq('is_verified', false)

      if (aErr) {
        console.error('Alumni Fetch Error:', aErr)
        toast.error('Failed to load alumni. Check RLS.')
      } else {
        setUnverifiedAlumni(alumni || [])
      }

      // 2. Fetch Unverified Jobs (Bulletproof manual join)
      const { data: rawJobs, error: jErr } = await supabase
        .from('job_postings')
        .select('*')
        .eq('is_verified', false)

      if (jErr) {
        console.error('Job Fetch Error:', jErr)
        toast.error('Failed to load jobs. Check RLS.')
        setUnverifiedJobs([])
      } else if (rawJobs && rawJobs.length > 0) {
        // Get all unique alumni IDs from the jobs
        const alumniIds = [...new Set(rawJobs.map(j => j.alumni_id).filter(Boolean))]
        
        // Fetch those alumni profiles manually
        let alumniData = []
        if (alumniIds.length > 0) {
          const { data: aData } = await supabase
            .from('profiles')
            .select('id, first_name, last_name, company')
            .in('id', alumniIds)
          alumniData = aData || []
        }

        // Merge the alumni data into the jobs
        const jobsWithAlumni = rawJobs.map(job => ({
          ...job,
          alumni: alumniData.find(a => a.id === job.alumni_id) || null
        }))

        setUnverifiedJobs(jobsWithAlumni)
      } else {
        setUnverifiedJobs([])
      }

      // 3. Fetch All Users for Directory
      const { data: users, error: uErr } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false })

      if (!uErr && users) setAllUsers(users)
      else setAllUsers([])
      
    } catch (err) {
      console.error('Error loading admin data:', err)
      toast.error('Failed to load admin data.')
    } finally {
      setRefreshing(false)
    }
  }

  const handleVerifyProfile = async (profileId) => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('profiles')
        .update({ is_verified: true, verified_at: new Date().toISOString() })
        .eq('id', profileId)
        .select()

      if (error) throw error
      if (!data || data.length === 0) {
        toast.error('⚠️ Update blocked by Supabase RLS. Disable RLS on the profiles table.', { duration: 8000 })
        return
      }

      toast.success('Profile verified successfully!')
      setUnverifiedAlumni(prev => prev.filter(a => a.id !== profileId))
      setAllUsers(prev => prev.map(u => u.id === profileId ? { ...u, is_verified: true } : u))
      if (selectedProfile && selectedProfile.id === profileId) {
        setSelectedProfile(prev => ({ ...prev, is_verified: true }))
      }
    } catch (err) {
      toast.error(err.message?.includes('RLS') || err.code === '42501' ? 'Row Level Security is blocking this update.' : 'Failed to verify profile.')
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyJob = async (jobId) => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('job_postings')
        .update({ is_verified: true, verified_at: new Date().toISOString() })
        .eq('id', jobId)
        .select()

      if (error) throw error
      if (!data || data.length === 0) {
        toast.error('⚠️ Update blocked by Supabase RLS. Check your job_postings policies.', { duration: 8000 })
        return
      }

      toast.success('Job approved and published!')
      setUnverifiedJobs(prev => prev.filter(j => j.id !== jobId))
    } catch (err) {
      console.error(err)
      toast.error('Failed to approve job.')
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteUser = async (userId) => {
    if (!window.confirm('Are you sure you want to permanently delete this user?')) return
    try {
      const { error } = await supabase.from('profiles').delete().eq('id', userId)
      if (error) throw error
      toast.success('User removed.')
      setAllUsers(prev => prev.filter(u => u.id !== userId))
      setUnverifiedAlumni(prev => prev.filter(a => a.id !== userId))
      if (selectedProfile && selectedProfile.id === userId) setSelectedProfile(null)
    } catch (err) {
      toast.error('Failed to delete user.')
    }
  }

  const handleDeleteJob = async (jobId) => {
    if (!window.confirm('Are you sure you want to delete this job posting?')) return
    try {
      const { error } = await supabase.from('job_postings').delete().eq('id', jobId)
      if (error) throw error
      toast.success('Job posting deleted.')
      setUnverifiedJobs(prev => prev.filter(j => j.id !== jobId))
    } catch (err) {
      toast.error('Failed to delete job.')
    }
  }

  const filteredUsers = allUsers.filter(u => {
    const matchesRole = userRoleFilter === 'all' || u.role === userRoleFilter
    const nameMatch = `${u.first_name || ''} ${u.last_name || ''}`.toLowerCase()
    const usernameMatch = (u.username || '').toLowerCase()
    const companyMatch = (u.company || u.college_name || '').toLowerCase()
    const searchLower = userSearch.toLowerCase()
    const matchesSearch = !searchLower || nameMatch.includes(searchLower) || usernameMatch.includes(searchLower) || companyMatch.includes(searchLower)
    return matchesRole && matchesSearch
  })

  const verifiedAlumniCount = allUsers.filter(u => u.role === 'alumni' && u.is_verified).length
  const studentsCount = allUsers.filter(u => u.role === 'student').length
  const alumniCount = allUsers.filter(u => u.role === 'alumni').length

  return (
    <div className="dashboard-layout">

      {/* Mobile Toggle */}
      <button
        className="mobile-toggle"
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
      >
        <i className={`fas fa-${mobileMenuOpen ? 'times' : 'bars'}`}></i>
      </button>

      {mobileMenuOpen && (
        <div className="sidebar-overlay" onClick={() => setMobileMenuOpen(false)} />
      )}

      {/* ================= Sidebar ================= */}
      <aside className={`sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <img src="/logo.png" alt="Logo" onError={(e) => { e.currentTarget.style.display = 'none' }} />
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
          <div className="profile-avatar admin-avatar">
            <i className="fas fa-shield-alt"></i>
          </div>
          <div className="profile-info">
            <h4>Administrator</h4>
            <p>System Console</p>
          </div>
        </div>

        <nav className="sidebar-nav">
          <button
            onClick={() => { setActiveTab('verification'); setMobileMenuOpen(false); }}
            className={`nav-item ${activeTab === 'verification' ? 'active' : ''}`}
          >
            <i className="fas fa-user-check"></i>
            <span>Profile Verification</span>
            {unverifiedAlumni.length > 0 && (
              <span className="nav-badge">{unverifiedAlumni.length}</span>
            )}
          </button>

          <button
            onClick={() => { setActiveTab('jobs'); setMobileMenuOpen(false); }}
            className={`nav-item ${activeTab === 'jobs' ? 'active' : ''}`}
          >
            <i className="fas fa-briefcase"></i>
            <span>Job Postings</span>
            {unverifiedJobs.length > 0 && (
              <span className="nav-badge">{unverifiedJobs.length}</span>
            )}
          </button>

          <button
            onClick={() => { setActiveTab('users'); setMobileMenuOpen(false); }}
            className={`nav-item ${activeTab === 'users' ? 'active' : ''}`}
          >
            <i className="fas fa-users-cog"></i>
            <span>User Directory</span>
            <span className="nav-badge nav-badge-blue">{allUsers.length}</span>
          </button>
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

          {/* Header */}
          <header className="page-header">
            <div>
              <h1>Admin Dashboard</h1>
              <p>Manage institutional verification and monitor platform activity.</p>
            </div>
            <div className="header-actions">
              <button onClick={fetchAdminData} className="btn btn-outline btn-sm" disabled={refreshing}>
                <i className={`fas fa-sync-alt ${refreshing ? 'fa-spin' : ''}`}></i>
                {refreshing ? 'Syncing...' : 'Sync Data'}
              </button>
              <div className="status-pill">
                <span className="status-dot"></span>
                System Operational
              </div>
            </div>
          </header>

          {/* KPI Stat Cards */}
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon icon-orange"><i className="fas fa-user-clock"></i></div>
              <div className="stat-data">
                <div className="stat-value">{unverifiedAlumni.length}</div>
                <div className="stat-label">Pending Profiles</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon icon-blue"><i className="fas fa-file-signature"></i></div>
              <div className="stat-data">
                <div className="stat-value">{unverifiedJobs.length}</div>
                <div className="stat-label">Pending Jobs</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon icon-purple"><i className="fas fa-users"></i></div>
              <div className="stat-data">
                <div className="stat-value">{allUsers.length}</div>
                <div className="stat-label">Total Accounts</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon icon-green"><i className="fas fa-check-double"></i></div>
              <div className="stat-data">
                <div className="stat-value">{verifiedAlumniCount}</div>
                <div className="stat-label">Verified Alumni</div>
              </div>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="tabs-container">
            <button onClick={() => setActiveTab('verification')} className={`tab-btn ${activeTab === 'verification' ? 'active' : ''}`}>
              <i className="fas fa-user-check"></i> Profiles <span className="tab-badge">{unverifiedAlumni.length}</span>
            </button>
            <button onClick={() => setActiveTab('jobs')} className={`tab-btn ${activeTab === 'jobs' ? 'active' : ''}`}>
              <i className="fas fa-briefcase"></i> Jobs <span className="tab-badge">{unverifiedJobs.length}</span>
            </button>
            <button onClick={() => setActiveTab('users')} className={`tab-btn ${activeTab === 'users' ? 'active' : ''}`}>
              <i className="fas fa-users-cog"></i> Directory <span className="tab-badge">{allUsers.length}</span>
            </button>
          </div>

          {/* TAB 1: Verification */}
          {activeTab === 'verification' && (
            <div className="tab-content">
              <div className="section-header">
                <h3>Alumni Pending Verification ({unverifiedAlumni.length})</h3>
              </div>

              {unverifiedAlumni.length === 0 ? (
                <div className="empty-state">
                  <i className="fas fa-check-circle"></i>
                  <h3>All Clear</h3>
                  <p>No alumni profiles are pending verification.</p>
                </div>
              ) : (
                <div className="card-grid">
                  {unverifiedAlumni.map((al) => (
                    <div key={al.id} className="data-card">
                      <div className="card-header">
                        <div className="avatar-circle">{al.first_name?.charAt(0) || 'A'}</div>
                        <div className="card-title">
                          <h4>{al.first_name} {al.last_name}</h4>
                          <p>@{al.username || 'user'}</p>
                        </div>
                      </div>
                      <div className="card-body">
                        <div className="info-row"><span>Company:</span> {al.company || 'N/A'}</div>
                        <div className="info-row"><span>College:</span> {al.college_name || 'N/A'}</div>
                        <div className="info-row"><span>Headline:</span> {al.headline || 'N/A'}</div>
                      </div>
                      <div className="card-footer">
                        <button onClick={() => handleVerifyProfile(al.id)} className="btn btn-success" disabled={loading}>
                          <i className="fas fa-check"></i> Verify
                        </button>
                        <button onClick={() => handleDeleteUser(al.id)} className="btn btn-danger" disabled={loading}>
                          <i className="fas fa-trash"></i>
                        </button>
                        <button onClick={() => setSelectedProfile(al)} className="btn btn-outline">View</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Jobs */}
          {activeTab === 'jobs' && (
            <div className="tab-content">
              <div className="section-header">
                <h3>Job Postings Pending Approval ({unverifiedJobs.length})</h3>
              </div>

              {unverifiedJobs.length === 0 ? (
                <div className="empty-state">
                  <i className="fas fa-check-circle"></i>
                  <h3>All Clear</h3>
                  <p>No job postings are pending review.</p>
                </div>
              ) : (
                <div className="job-list">
                  {unverifiedJobs.map((job) => (
                    <div key={job.id} className="job-card">
                      <div className="job-header">
                        <div>
                          <h4>{job.job_title}</h4>
                          <div className="company-name">{job.company_name}</div>
                          {job.alumni && (
                            <div className="posted-by">
                              Posted by: {job.alumni.first_name} {job.alumni.last_name}
                            </div>
                          )}
                        </div>
                        <span className="badge badge-orange">Pending Review</span>
                      </div>

                      <div className="job-description">
                        <p>{job.job_description}</p>
                      </div>

                      <div className="job-meta">
                        {job.location && <span><i className="fas fa-map-marker-alt"></i> {job.location}</span>}
                        {job.job_type && <span><i className="fas fa-briefcase"></i> {job.job_type}</span>}
                        {job.experience_level && <span><i className="fas fa-chart-line"></i> {job.experience_level}</span>}
                      </div>

                      <div className="job-actions">
                        <button onClick={() => handleVerifyJob(job.id)} className="btn btn-success" disabled={loading}>
                          <i className="fas fa-check"></i> Approve
                        </button>
                        <button onClick={() => handleDeleteJob(job.id)} className="btn btn-danger" disabled={loading}>
                          <i className="fas fa-trash"></i> Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: User Directory */}
          {activeTab === 'users' && (
            <div className="tab-content">
              <div className="toolbar">
                <div className="filter-group">
                  <button onClick={() => setUserRoleFilter('all')} className={`filter-btn ${userRoleFilter === 'all' ? 'active' : ''}`}>All ({allUsers.length})</button>
                  <button onClick={() => setUserRoleFilter('student')} className={`filter-btn ${userRoleFilter === 'student' ? 'active' : ''}`}>Students ({studentsCount})</button>
                  <button onClick={() => setUserRoleFilter('alumni')} className={`filter-btn ${userRoleFilter === 'alumni' ? 'active' : ''}`}>Alumni ({alumniCount})</button>
                </div>
                <div className="search-bar">
                  <i className="fas fa-search"></i>
                  <input type="text" placeholder="Search users..." value={userSearch} onChange={(e) => setUserSearch(e.target.value)} />
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <div className="empty-state">
                  <i className="fas fa-users-slash"></i>
                  <h3>No Users Found</h3>
                  <p>No users match your current search or filter criteria.</p>
                </div>
              ) : (
                <div className="table-container">
                  <div className="table-scroll-hint">Swipe to view more →</div>
                  <table>
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Role</th>
                        <th>Organization</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <div className="user-cell">
                              <div className="avatar-sm">{u.first_name?.charAt(0) || 'U'}</div>
                              <div>
                                <div className="user-name">{u.first_name} {u.last_name}</div>
                                <div className="user-handle">@{u.username || u.id?.slice(0, 8)}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className={`badge badge-${u.role === 'admin' ? 'red' : u.role === 'alumni' ? 'green' : 'blue'}`}>
                              {u.role || 'student'}
                            </span>
                          </td>
                          <td className="text-muted">{u.company || u.college_name || 'N/A'}</td>
                          <td>
                            {u.is_verified ? (
                              <span className="status-text success"><i className="fas fa-check-circle"></i> Verified</span>
                            ) : u.role === 'student' ? (
                              <span className="status-text info"><i className="fas fa-user-graduate"></i> Active</span>
                            ) : (
                              <span className="status-text warning"><i className="fas fa-clock"></i> Pending</span>
                            )}
                          </td>
                          <td>
                            <div className="action-buttons">
                              {!u.is_verified && (
                                <button onClick={() => handleVerifyProfile(u.id)} className="btn-icon btn-success-light" title="Verify">
                                  <i className="fas fa-check"></i>
                                </button>
                              )}

                              <button onClick={() => setSelectedProfile(u)} className="btn-icon btn-outline-light" title="View Profile">
                                <i className="fas fa-eye"></i>
                              </button>

                              <button onClick={() => handleDeleteUser(u.id)} className="btn-icon btn-danger-light" title="Delete">
                                <i className="fas fa-trash"></i>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

        </div>
      </main>

      {/* ================= PROFILE MODAL ================= */}
      {selectedProfile && (
        <div className="modal-overlay" onClick={() => setSelectedProfile(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setSelectedProfile(null)} aria-label="Close">
              <i className="fas fa-times"></i>
            </button>

            <div className="modal-header">
              <div className="modal-avatar">
                {selectedProfile.first_name?.charAt(0) || 'U'}
              </div>
              <div className="modal-title">
                <h2>{selectedProfile.first_name} {selectedProfile.last_name}</h2>
                <p>@{selectedProfile.username || 'user'} · {selectedProfile.role}</p>
              </div>
            </div>

            <div className="modal-body">
              <div className="modal-info-grid">
                <div className="modal-info-item">
                  <label>Email Address</label>
                  <p>{selectedProfile.email || 'Not available'}</p>
                </div>
                <div className="modal-info-item">
                  <label>Organization</label>
                  <p>{selectedProfile.company || selectedProfile.college_name || 'N/A'}</p>
                </div>
                <div className="modal-info-item">
                  <label>Headline</label>
                  <p>{selectedProfile.headline || 'No headline added'}</p>
                </div>
                <div className="modal-info-item">
                  <label>Account Status</label>
                  <p>
                    {selectedProfile.is_verified ? (
                      <span className="status-text success"><i className="fas fa-check-circle"></i> Verified</span>
                    ) : (
                      <span className="status-text warning"><i className="fas fa-clock"></i> Pending Verification</span>
                    )}
                  </p>
                </div>
              </div>

              {selectedProfile.about && (
                <div className="modal-about">
                  <label>About</label>
                  <p>{selectedProfile.about}</p>
                </div>
              )}

              {selectedProfile.skills && (
                <div className="modal-skills">
                  <label>Skills</label>
                  <div className="skills-list">
                    {Array.isArray(selectedProfile.skills)
                      ? selectedProfile.skills.map((skill, i) => <span key={i} className="skill-tag">{skill}</span>)
                      : selectedProfile.skills.split(',').map((skill, i) => <span key={i} className="skill-tag">{skill.trim()}</span>)
                    }
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer">
              {!selectedProfile.is_verified && (
                <button onClick={() => handleVerifyProfile(selectedProfile.id)} className="btn btn-success" disabled={loading}>
                  <i className="fas fa-check"></i> Verify Account
                </button>
              )}
              <button onClick={() => setSelectedProfile(null)} className="btn btn-outline">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= Scoped Styles ================= */}
      <style>{`
        /* All your existing CSS is kept exactly the same here */
        .dashboard-layout {
          display: flex;
          min-height: 100vh;
          min-height: 100dvh;
          background: #f8fafc;
          font-family: inherit;
        }

        .sidebar {
          width: 280px;
          background: #ffffff;
          border-right: 1px solid #e2e8f0;
          display: flex;
          flex-direction: column;
          position: fixed;
          inset: 0 auto 0 0;
          z-index: 100;
          transition: transform 0.3s ease;
          overflow-y: auto;
          -webkit-overflow-scrolling: touch;
        }

        .sidebar-brand {
          height: 72px;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 0 24px;
          border-bottom: 1px solid #e2e8f0;
          flex-shrink: 0;
          position: sticky;
          top: 0;
          background: #fff;
          z-index: 2;
        }
        .sidebar-brand img { height: 32px; object-fit: contain; }
        .sidebar-brand span {
          font-size: 1.15rem;
          font-weight: 800;
          color: #0f172a;
          letter-spacing: -0.02em;
          flex: 1;
        }
        .sidebar-close {
          display: none;
          width: 36px;
          height: 36px;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
          background: #fff;
          color: #64748b;
          font-size: 1rem;
          cursor: pointer;
          align-items: center;
          justify-content: center;
          transition: all 0.2s;
        }
        .sidebar-close:hover { background: #f1f5f9; color: #0f172a; }

        .sidebar-profile {
          padding: 24px;
          display: flex;
          align-items: center;
          gap: 14px;
          border-bottom: 1px solid #e2e8f0;
          flex-shrink: 0;
        }
        .admin-avatar {
          width: 42px; height: 42px;
          border-radius: 12px;
          background: #fee2e2;
          color: #dc2626;
          display: flex; align-items: center; justify-content: center;
          font-size: 1.1rem;
          flex-shrink: 0;
        }
        .sidebar-profile h4 { margin: 0; font-size: 0.95rem; font-weight: 700; color: #0f172a; }
        .sidebar-profile p { margin: 2px 0 0; font-size: 0.78rem; color: #64748b; }

        .sidebar-nav {
          flex: 1;
          padding: 20px 16px;
          display: flex;
          flex-direction: column;
          gap: 6px;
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
          cursor: pointer;
          transition: all 0.2s;
          width: 100%;
          text-align: left;
          font-family: inherit;
          min-height: 44px;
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
        }
        .nav-badge-blue { background: #4361ee; }

        .sidebar-footer {
          padding: 20px;
          border-top: 1px solid #e2e8f0;
          flex-shrink: 0;
        }
        .logout-btn {
          display: flex;
          align-items: center;
          gap: 10px;
          width: 100%;
          padding: 12px 16px;
          border-radius: 10px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          color: #64748b;
          font-weight: 600;
          font-family: inherit;
          cursor: pointer;
          transition: all 0.2s;
          min-height: 44px;
        }
        .logout-btn:hover { background: #fee2e2; color: #dc2626; border-color: #fecaca; }

        .dashboard-main {
          flex: 1;
          margin-left: 280px;
          padding: 32px 40px;
          min-width: 0;
          width: 100%;
        }
        .dashboard-content {
          max-width: 1200px;
          margin: 0 auto;
          width: 100%;
        }

        .page-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 32px;
          flex-wrap: wrap;
          gap: 20px;
        }
        .page-header h1 {
          font-size: 1.8rem;
          font-weight: 800;
          color: #0f172a;
          margin: 0 0 4px;
          letter-spacing: -0.025em;
          line-height: 1.2;
        }
        .page-header p {
          color: #64748b;
          font-size: 0.95rem;
          margin: 0;
        }
        .header-actions {
          display: flex;
          align-items: center;
          gap: 12px;
          flex-wrap: wrap;
        }
        .status-pill {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          background: #ecfdf5;
          border: 1px solid #bbf7d0;
          border-radius: 999px;
          color: #047857;
          font-size: 0.8rem;
          font-weight: 600;
          white-space: nowrap;
        }
        .status-dot {
          width: 6px; height: 6px;
          border-radius: 50%;
          background: #10b981;
          flex-shrink: 0;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 20px;
          margin-bottom: 32px;
        }
        .stat-card {
          background: #ffffff;
          padding: 24px;
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.03);
          display: flex;
          align-items: center;
          gap: 16px;
          transition: transform 0.2s, box-shadow 0.2s;
          min-width: 0;
        }
        .stat-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 20px -10px rgba(15, 23, 42, 0.1);
        }
        .stat-icon {
          width: 52px; height: 52px;
          border-radius: 14px;
          display: flex; align-items: center; justify-content: center;
          font-size: 1.4rem;
          flex-shrink: 0;
        }
        .icon-orange { background: #fff7ed; color: #ea580c; }
        .icon-blue { background: #eff6ff; color: #2563eb; }
        .icon-purple { background: #faf5ff; color: #7e22ce; }
        .icon-green { background: #f0fdf4; color: #16a34a; }

        .stat-data { min-width: 0; }
        .stat-value {
          font-size: 1.8rem;
          font-weight: 800;
          color: #0f172a;
          line-height: 1.1;
          letter-spacing: -0.02em;
        }
        .stat-label {
          font-size: 0.85rem;
          color: #64748b;
          font-weight: 500;
          margin-top: 2px;
        }

        .tabs-container {
          display: flex;
          gap: 8px;
          border-bottom: 1px solid #e2e8f0;
          margin-bottom: 28px;
          overflow-x: auto;
          padding-bottom: 1px;
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        .tabs-container::-webkit-scrollbar { display: none; }
        .tab-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 12px 20px;
          background: transparent;
          border: none;
          border-bottom: 2px solid transparent;
          color: #64748b;
          font-size: 0.92rem;
          font-weight: 600;
          font-family: inherit;
          cursor: pointer;
          transition: all 0.2s;
          white-space: nowrap;
          flex-shrink: 0;
          min-height: 44px;
        }
        .tab-btn:hover { color: #0f172a; }
        .tab-btn.active {
          color: #4361ee;
          border-bottom-color: #4361ee;
        }
        .tab-badge {
          background: #f1f5f9;
          color: #475569;
          padding: 2px 8px;
          border-radius: 999px;
          font-size: 0.75rem;
        }
        .tab-btn.active .tab-badge {
          background: #eef2ff;
          color: #4361ee;
        }

        .section-header {
          margin-bottom: 20px;
        }
        .section-header h3 {
          font-size: 1.15rem;
          font-weight: 700;
          color: #0f172a;
          margin: 0;
          line-height: 1.3;
        }

        .empty-state {
          text-align: center;
          padding: 64px 20px;
          background: #ffffff;
          border-radius: 16px;
          border: 1px dashed #cbd5e1;
        }
        .empty-state i {
          font-size: 2.5rem;
          color: #94a3b8;
          margin-bottom: 16px;
        }
        .empty-state h3 { font-size: 1.1rem; font-weight: 700; color: #0f172a; margin: 0 0 8px; }
        .empty-state p { color: #64748b; font-size: 0.9rem; margin: 0; }

        .card-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
          gap: 20px;
        }
        .data-card {
          background: #ffffff;
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.03);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          min-width: 0;
        }
        .card-header {
          padding: 20px;
          display: flex;
          align-items: center;
          gap: 14px;
          border-bottom: 1px solid #f1f5f9;
          min-width: 0;
        }
        .avatar-circle {
          width: 48px; height: 48px;
          border-radius: 50%;
          background: #eef2ff;
          color: #4361ee;
          display: flex; align-items: center; justify-content: center;
          font-weight: 700; font-size: 1.2rem;
          flex-shrink: 0;
        }
        .card-title { min-width: 0; }
        .card-title h4 { margin: 0; font-size: 1.05rem; font-weight: 700; color: #0f172a; word-break: break-word; }
        .card-title p { margin: 2px 0 0; font-size: 0.85rem; color: #64748b; word-break: break-word; }

        .card-body {
          padding: 20px;
          display: flex;
          flex-direction: column;
          gap: 10px;
          flex: 1;
        }
        .info-row {
          font-size: 0.88rem;
          color: #334155;
          word-break: break-word;
        }
        .info-row span {
          color: #64748b;
          font-weight: 500;
          margin-right: 6px;
        }

        .card-footer {
          padding: 16px 20px;
          background: #f8fafc;
          border-top: 1px solid #f1f5f9;
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
        }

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
          min-height: 40px;
          white-space: nowrap;
        }
        .btn-sm { padding: 8px 14px; font-size: 0.85rem; min-height: 36px; }
        .btn-success { background: #10b981; color: #fff; }
        .btn-success:hover:not(:disabled) { background: #059669; }
        .btn-danger { background: #ef4444; color: #fff; }
        .btn-danger:hover:not(:disabled) { background: #dc2626; }
        .btn-outline { background: #fff; border-color: #cbd5e1; color: #0f172a; }
        .btn-outline:hover { background: #f8fafc; border-color: #94a3b8; }
        .btn-primary { background: #4361ee; color: #fff; }
        .btn-primary:hover:not(:disabled) { background: #3730a3; }
        .btn:disabled { opacity: 0.6; cursor: not-allowed; }

        .job-list {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }
        .job-card {
          background: #ffffff;
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          padding: 24px;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.03);
          min-width: 0;
        }
        .job-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 20px;
          margin-bottom: 16px;
          flex-wrap: wrap;
        }
        .job-header h4 { margin: 0 0 4px; font-size: 1.2rem; font-weight: 700; color: #0f172a; word-break: break-word; }
        .company-name { color: #4361ee; font-weight: 600; font-size: 0.95rem; }
        .posted-by { font-size: 0.85rem; color: #64748b; margin-top: 4px; }

        .job-description {
          color: #475569;
          font-size: 0.92rem;
          line-height: 1.6;
          margin-bottom: 16px;
          word-break: break-word;
        }

        .job-meta {
          display: flex;
          gap: 20px;
          flex-wrap: wrap;
          font-size: 0.85rem;
          color: #64748b;
          padding-top: 16px;
          border-top: 1px solid #f1f5f9;
          margin-bottom: 20px;
        }
        .job-meta i { color: #4361ee; margin-right: 6px; }

        .job-actions {
          display: flex;
          gap: 12px;
          flex-wrap: wrap;
        }

        .toolbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 16px;
          margin-bottom: 20px;
        }
        .filter-group {
          display: flex;
          gap: 8px;
          background: #ffffff;
          padding: 4px;
          border-radius: 12px;
          border: 1px solid #e2e8f0;
          overflow-x: auto;
          scrollbar-width: none;
        }
        .filter-group::-webkit-scrollbar { display: none; }
        .filter-btn {
          padding: 8px 16px;
          border: none;
          background: transparent;
          border-radius: 8px;
          font-size: 0.85rem;
          font-weight: 600;
          color: #64748b;
          cursor: pointer;
          transition: all 0.2s;
          font-family: inherit;
          white-space: nowrap;
          min-height: 36px;
        }
        .filter-btn:hover { color: #0f172a; }
        .filter-btn.active {
          background: #eef2ff;
          color: #4361ee;
          box-shadow: 0 1px 3px rgba(0,0,0,0.05);
        }

        .search-bar {
          position: relative;
          display: flex;
          align-items: center;
          width: 300px;
          max-width: 100%;
        }
        .search-bar i {
          position: absolute;
          left: 14px;
          color: #94a3b8;
        }
        .search-bar input {
          width: 100%;
          padding: 10px 14px 10px 40px;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          font-size: 0.9rem;
          font-family: inherit;
          transition: all 0.2s;
          min-height: 40px;
        }
        .search-bar input:focus {
          outline: none;
          border-color: #4361ee;
          box-shadow: 0 0 0 3px rgba(67, 97, 238, 0.1);
        }

        .table-container {
          background: #ffffff;
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.03);
          overflow: hidden;
          position: relative;
        }
        .table-scroll-hint {
          display: none;
          padding: 8px 16px;
          font-size: 0.72rem;
          color: #94a3b8;
          background: #f8fafc;
          border-bottom: 1px solid #f1f5f9;
          text-align: center;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
        }
        th {
          background: #f8fafc;
          padding: 14px 24px;
          font-size: 0.78rem;
          font-weight: 700;
          color: #475569;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          border-bottom: 1px solid #e2e8f0;
          white-space: nowrap;
        }
        td {
          padding: 16px 24px;
          border-bottom: 1px solid #f1f5f9;
          vertical-align: middle;
        }
        tbody tr:hover { background: #f8fafc; }
        tbody tr:last-child td { border-bottom: none; }

        .user-cell { display: flex; align-items: center; gap: 12px; }
        .avatar-sm {
          width: 38px; height: 38px;
          border-radius: 50%;
          background: #eef2ff;
          color: #4361ee;
          display: flex; align-items: center; justify-content: center;
          font-weight: 700; font-size: 0.95rem;
          flex-shrink: 0;
        }
        .user-name { font-weight: 600; color: #0f172a; font-size: 0.92rem; }
        .user-handle { font-size: 0.8rem; color: #64748b; }
        .text-muted { color: #475569; font-size: 0.9rem; }

        .badge {
          display: inline-flex;
          padding: 4px 10px;
          border-radius: 999px;
          font-size: 0.75rem;
          font-weight: 700;
          text-transform: capitalize;
          letter-spacing: 0.02em;
          white-space: nowrap;
        }
        .badge-red { background: #fee2e2; color: #b91c1c; }
        .badge-green { background: #dcfce7; color: #15803d; }
        .badge-blue { background: #e0e7ff; color: #4338ca; }
        .badge-orange { background: #ffedd5; color: #c2410c; }

        .status-text {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 0.85rem;
          font-weight: 600;
          white-space: nowrap;
        }
        .status-text.success { color: #16a34a; }
        .status-text.info { color: #2563eb; }
        .status-text.warning { color: #d97706; }

        .action-buttons { display: flex; justify-content: flex-end; gap: 6px; }
        .btn-icon {
          width: 32px; height: 32px;
          border-radius: 8px;
          display: flex; align-items: center; justify-content: center;
          border: 1px solid transparent;
          background: transparent;
          cursor: pointer;
          transition: all 0.2s;
          font-size: 0.85rem;
          color: #64748b;
          flex-shrink: 0;
        }
        .btn-success-light:hover { background: #dcfce7; color: #16a34a; }
        .btn-outline-light:hover { background: #f1f5f9; color: #0f172a; border-color: #cbd5e1; }
        .btn-danger-light:hover { background: #fee2e2; color: #dc2626; }

        .modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.5);
          backdrop-filter: blur(4px);
          z-index: 1000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          animation: fadeIn 0.2s ease;
          overflow-y: auto;
        }

        .modal-content {
          background: #ffffff;
          width: 100%;
          max-width: 560px;
          max-height: calc(100dvh - 40px);
          border-radius: 20px;
          box-shadow: 0 24px 48px -12px rgba(0,0,0,0.2);
          position: relative;
          overflow-y: auto;
          animation: slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .modal-close {
          position: absolute;
          top: 20px;
          right: 20px;
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: #f1f5f9;
          border: none;
          color: #64748b;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s;
          z-index: 10;
        }
        .modal-close:hover { background: #fee2e2; color: #dc2626; }

        .modal-header {
          padding: 32px 32px 20px;
          display: flex;
          align-items: center;
          gap: 20px;
          border-bottom: 1px solid #f1f5f9;
          min-width: 0;
        }
        .modal-avatar {
          width: 64px;
          height: 64px;
          border-radius: 50%;
          background: #eef2ff;
          color: #4361ee;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.6rem;
          font-weight: 800;
          flex-shrink: 0;
        }
        .modal-title { min-width: 0; }
        .modal-title h2 { margin: 0 0 4px; font-size: 1.4rem; font-weight: 800; color: #0f172a; word-break: break-word; }
        .modal-title p { margin: 0; font-size: 0.9rem; color: #64748b; text-transform: capitalize; word-break: break-word; }

        .modal-body { padding: 24px 32px; }

        .modal-info-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
          margin-bottom: 24px;
        }
        .modal-info-item label {
          display: block;
          font-size: 0.78rem;
          font-weight: 600;
          color: #64748b;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          margin-bottom: 4px;
        }
        .modal-info-item p { margin: 0; font-size: 0.95rem; color: #0f172a; font-weight: 500; word-break: break-word; }

        .modal-about { margin-bottom: 24px; }
        .modal-about label { display: block; font-size: 0.8rem; font-weight: 700; color: #0f172a; margin-bottom: 8px; }
        .modal-about p { margin: 0; font-size: 0.92rem; color: #475569; line-height: 1.6; word-break: break-word; }

        .modal-skills label { display: block; font-size: 0.8rem; font-weight: 700; color: #0f172a; margin-bottom: 8px; }
        .skills-list { display: flex; flex-wrap: wrap; gap: 8px; }
        .skill-tag {
          padding: 4px 12px;
          background: #f1f5f9;
          color: #334155;
          border-radius: 999px;
          font-size: 0.8rem;
          font-weight: 600;
        }

        .modal-footer {
          padding: 20px 32px;
          background: #f8fafc;
          border-top: 1px solid #f1f5f9;
          display: flex;
          justify-content: flex-end;
          gap: 12px;
          flex-wrap: wrap;
        }

        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(20px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }

        .mobile-toggle {
          display: none;
          position: fixed;
          right: 24px;
          bottom: calc(24px + env(safe-area-inset-bottom, 0px));
          width: 56px; height: 56px;
          border-radius: 50%;
          background: #0f172a;
          color: #fff;
          border: none;
          font-size: 1.2rem;
          box-shadow: 0 8px 24px rgba(0,0,0,0.2);
          z-index: 200;
          cursor: pointer;
          align-items: center;
          justify-content: center;
        }
        .sidebar-overlay {
          display: none;
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.4);
          backdrop-filter: blur(2px);
          z-index: 99;
        }

        @media (max-width: 1024px) {
          .sidebar { transform: translateX(-100%); box-shadow: 0 0 40px rgba(0,0,0,0.15); }
          .sidebar.mobile-open { transform: translateX(0); }
          .sidebar-close { display: flex; }
          .dashboard-main { margin-left: 0; padding: 24px 20px; }
          .mobile-toggle { display: flex; }
          .sidebar-overlay { display: block; }
          .page-header { flex-direction: column; align-items: stretch; }
          .header-actions { justify-content: space-between; }
          .stats-grid { grid-template-columns: repeat(2, 1fr); }
        }

        @media (max-width: 768px) {
          .dashboard-main { padding: 20px 14px; }
          .page-header h1 { font-size: 1.45rem; }
          .page-header p { font-size: 0.88rem; }
          .header-actions { flex-direction: column; align-items: stretch; }
          .header-actions .btn { width: 100%; }
          .status-pill { justify-content: center; }

          .stats-grid { grid-template-columns: 1fr 1fr; gap: 12px; }
          .stat-card { padding: 16px; gap: 12px; }
          .stat-icon { width: 44px; height: 44px; font-size: 1.1rem; border-radius: 12px; }
          .stat-value { font-size: 1.4rem; }
          .stat-label { font-size: 0.75rem; }

          .tabs-container { gap: 2px; margin-bottom: 20px; }
          .tab-btn { padding: 10px 12px; font-size: 0.82rem; }
          .tab-btn i { font-size: 0.9rem; }

          .card-grid { grid-template-columns: 1fr; gap: 14px; }
          .data-card, .job-card { padding: 0; }
          .card-header, .card-body, .card-footer { padding: 16px; }
          .job-card { padding: 18px; border-radius: 14px; }
          .job-header h4 { font-size: 1.05rem; }
          .job-actions .btn { flex: 1; }

          .toolbar { flex-direction: column; align-items: stretch; gap: 12px; }
          .filter-group { width: 100%; }
          .filter-btn { flex: 1; text-align: center; padding: 8px 10px; font-size: 0.8rem; }
          .search-bar { width: 100%; }

          .table-container { overflow-x: auto; -webkit-overflow-scrolling: touch; }
          .table-scroll-hint { display: block; }
          table { min-width: 680px; }
          th, td { padding: 12px 16px; }

          .empty-state { padding: 48px 16px; }

          .modal-overlay { padding: 12px; align-items: flex-start; }
          .modal-content { max-height: calc(100dvh - 24px); border-radius: 16px; }
          .modal-header { padding: 24px 20px 16px; }
          .modal-avatar { width: 52px; height: 52px; font-size: 1.3rem; }
          .modal-title h2 { font-size: 1.2rem; }
          .modal-body { padding: 20px; }
          .modal-info-grid { grid-template-columns: 1fr; gap: 16px; margin-bottom: 20px; }
          .modal-footer { padding: 16px 20px; }
          .modal-footer .btn { flex: 1; }
        }

        @media (max-width: 400px) {
          .stats-grid { grid-template-columns: 1fr; }
          .tab-btn { padding: 8px 10px; font-size: 0.78rem; gap: 6px; }
          .tab-btn i { display: none; }
          .page-header h1 { font-size: 1.3rem; }
          .data-card .card-footer { flex-direction: column; }
          .data-card .card-footer .btn { width: 100%; }
        }
      `}</style>
    </div>
  )
}