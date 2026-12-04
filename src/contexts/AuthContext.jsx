import React, { createContext, useContext, useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const initializedRef = useRef(false)

  const fetchProfile = async (userId) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single()

      if (error && error.code !== 'PGRST116') {
        console.error('Error fetching profile:', error.message)
      }
      setProfile(data || null)
    } catch (err) {
      console.error('Unexpected error fetching profile:', err)
      setProfile(null)
    }
  }

  useEffect(() => {
    let isMounted = true

    const restoreSession = async () => {
      // 1. LOCAL ADMIN CHECK — must happen before anything else
      const storedAdmin = localStorage.getItem('rb_local_admin')
      if (storedAdmin) {
        try {
          const parsed = JSON.parse(storedAdmin)
          if (isMounted) {
            setUser(parsed.user)
            setProfile(parsed.profile)
            setLoading(false)
            initializedRef.current = true
          }
          return
        } catch {
          localStorage.removeItem('rb_local_admin')
        }
      }

      // 2. SUPABASE SESSION RESTORE
      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (!isMounted) return

        const currentUser = session?.user ?? null
        setUser(currentUser)

        if (currentUser) {
          await fetchProfile(currentUser.id)
        } else {
          setProfile(null)
        }
      } catch (err) {
        console.error('Session restore failed:', err)
        if (isMounted) setProfile(null)
      } finally {
        if (isMounted) {
          setLoading(false)
          initializedRef.current = true
        }
      }
    }

    restoreSession()

    // 3. LISTEN FOR REAL AUTH CHANGES ONLY
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!isMounted) return

        // 🚨 CRITICAL FIX: ignore the INITIAL_SESSION event that fires on mount
        // This is what was causing the "logout on refresh" race condition.
        if (event === 'INITIAL_SESSION') return

        // Ignore any events before our manual restore finishes
        if (!initializedRef.current) return

        const currentUser = session?.user ?? null

        if (event === 'SIGNED_OUT') {
          // Don't wipe local admin profile if local admin flag still exists
          const localAdmin = localStorage.getItem('rb_local_admin')
          if (!localAdmin) {
            setUser(null)
            setProfile(null)
          }
          return
        }

        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          setUser(currentUser)
          if (currentUser) {
            await fetchProfile(currentUser.id)
          }
        }
      }
    )

    return () => {
      isMounted = false
      subscription?.unsubscribe()
    }
  }, [])

  const signUp = async ({ email, password, role, firstName, lastName, username }) => {
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          first_name: firstName,
          last_name: lastName,
          role: role || 'student',
          username: username
        }
      }
    })

    if (authError) throw authError

    if (authData?.user) {
      const profilePayload = {
        id: authData.user.id,
        username: username || email.split('@')[0],
        first_name: firstName || '',
        last_name: lastName || '',
        role: role || 'student',
        trust_score: role === 'alumni' ? 50 : 20,
        is_verified: role === 'student' ? true : false
      }

      const { error: profileError } = await supabase
        .from('profiles')
        .upsert(profilePayload)

      if (profileError) {
        console.warn('Profile upsert warning:', profileError.message)
      }
    }

    return authData
  }

  const signIn = async ({ email, password }) => {
    const cleanIdentifier = (email || '').trim().toLowerCase()

    // Direct Admin Login (Local fallback)
    if ((cleanIdentifier === 'admin' || cleanIdentifier === 'admin@referralbridge.com') && password === 'admin123') {
      const mockAdminUser = { id: 'admin-master-id', email: 'admin@referralbridge.com' }
      const mockAdminProfile = {
        id: 'admin-master-id',
        username: 'admin',
        first_name: 'Master',
        last_name: 'Admin',
        role: 'admin',
        is_verified: true,
        created_at: new Date().toISOString()
      }

      localStorage.setItem('rb_local_admin', JSON.stringify({ user: mockAdminUser, profile: mockAdminProfile }))
      setUser(mockAdminUser)
      setProfile(mockAdminProfile)
      setLoading(false)
      initializedRef.current = true
      return { user: mockAdminUser, profile: mockAdminProfile }
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    })
    if (error) throw error
    return data
  }

  const signOut = async () => {
    localStorage.removeItem('rb_local_admin')
    try {
      await supabase.auth.signOut()
    } catch {
      // Ignore offline / unauthenticated signOut error
    }
    setUser(null)
    setProfile(null)
  }

  const updateProfileState = (updatedProfile) => {
    setProfile(prev => ({ ...prev, ...updatedProfile }))
  }

  const value = {
    user,
    profile,
    loading,
    signUp,
    signIn,
    signOut,
    fetchProfile,
    updateProfileState
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}