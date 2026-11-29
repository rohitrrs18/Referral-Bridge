import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import toast from 'react-hot-toast'

export default function AlumniList() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [alumni, setAlumni] = useState([])
  const [connections, setConnections] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchAlumniAndConnections()
  }, [user])

  const fetchAlumniAndConnections = async () => {
    setLoading(true)
    try {
      const { data: alumniData } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'alumni')

      if (alumniData) setAlumni(alumniData)

      if (user) {
        const { data: connData } = await supabase
          .from('friend_requests')
          .select('*')
          .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)

        if (connData) setConnections(connData)
      }
    } catch (err) {
      console.error('Error fetching alumni:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleConnect = async (alumniId) => {
    if (!user) {
      toast.error('Please login to connect!')
      navigate('/login')
      return
    }

    try {
      const { error } = await supabase.from('friend_requests').insert({
        sender_id: user.id,
        receiver_id: alumniId,
        status: 'pending'
      })

      if (error) throw error
      toast.success('Connection request sent!')
      fetchAlumniAndConnections()
    } catch (err) {
      toast.error(err.message || 'Could not send request.')
    }
  }

  const getConnectionStatus = (alumniId) => {
    const conn = connections.find(
      c => (c.sender_id === alumniId && c.receiver_id === user?.id) ||
           (c.receiver_id === alumniId && c.sender_id === user?.id)
    )
    return conn ? conn.status : null
  }

  return (
    <div>
      <Navbar />

      <div style={{ maxWidth: '1200px', margin: '40px auto', padding: '0 20px' }}>
        <div className="dashboard-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '15px' }}>
          <div>
            <h2>Alumni Directory</h2>
            <p>Connect with verified graduates and mentors from your college.</p>
          </div>
          <input
            type="text"
            placeholder="Search alumni by name, company, skills..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ padding: '10px 16px', border: '1px solid #ced4da', borderRadius: '8px', minWidth: '300px' }}
          />
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '50px' }}>Loading alumni...</div>
        ) : (
          <div className="profile-grid">
            {alumni
              .filter(a =>
                `${a.first_name} ${a.last_name}`.toLowerCase().includes(search.toLowerCase()) ||
                a.company?.toLowerCase().includes(search.toLowerCase()) ||
                a.skills?.toLowerCase().includes(search.toLowerCase())
              )
              .map((al) => {
                const status = getConnectionStatus(al.id)
                return (
                  <div key={al.id} className="profile-card">
                    <div className="profile-header">
                      <div className="profile-avatar">
                        <i className="fas fa-user-tie"></i>
                      </div>
                      <div className="profile-info">
                        <h4>{al.first_name} {al.last_name}</h4>
                        <p>{al.company || al.headline || 'Alumni'}</p>
                      </div>
                    </div>

                    <div className="profile-details">
                      <p style={{ fontSize: '0.88rem', color: '#6c757d', marginBottom: '12px' }}>
                        {al.about || 'Alumni member available for career advice and referrals.'}
                      </p>

                      <div className="alumni-skills">
                        {(typeof al.skills === 'string' ? al.skills.split(',') : Array.isArray(al.skills) ? al.skills : []).slice(0, 4).map((s, i) => (
                          <span key={i} className="skill-tag">{String(s).trim()}</span>
                        ))}
                      </div>
                    </div>

                    <div className="profile-actions">
                      <Link to={`/profile/${al.id}`} className="btn btn-outline btn-sm" style={{ flex: 1 }}>
                        View Profile
                      </Link>

                      {status === 'accepted' ? (
                        <Link to="/dashboard" className="btn btn-success btn-sm" style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                          <i className="fas fa-comments"></i> Chat
                        </Link>
                      ) : status === 'pending' ? (
                        <button className="btn btn-secondary btn-sm" style={{ flex: 1, opacity: 0.85 }} disabled>
                          <i className="fas fa-clock"></i> Sent
                        </button>
                      ) : (
                        <button
                          onClick={() => handleConnect(al.id)}
                          className="btn btn-primary btn-sm"
                          style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                        >
                          <i className="fas fa-user-plus"></i> Connect
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
          </div>
        )}
      </div>

      <Footer />
    </div>
  )
}
