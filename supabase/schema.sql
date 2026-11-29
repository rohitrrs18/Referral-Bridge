-- ==============================================================================
-- REFERRAL BRIDGE - SUPABASE POSTGRESQL SCHEMA
-- Innovate India Hackathon 2026
-- ==============================================================================

-- 1. Enable Required Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==============================================================================
-- 2. CREATE TABLES
-- ==============================================================================

-- Table: profiles (Extended user profile linked with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE,
  first_name TEXT DEFAULT '',
  last_name TEXT DEFAULT '',
  role TEXT CHECK (role IN ('student', 'alumni', 'admin')) NOT NULL DEFAULT 'student',
  headline TEXT DEFAULT '',
  about TEXT DEFAULT '',
  skills TEXT DEFAULT '',
  education TEXT DEFAULT '',
  experience TEXT DEFAULT '',
  resume_url TEXT,
  avatar_url TEXT,
  college_name TEXT DEFAULT '',
  graduation_year INT,
  company TEXT DEFAULT '',
  trust_score INT DEFAULT 50,
  is_verified BOOLEAN DEFAULT false,
  verified_by UUID REFERENCES auth.users(id),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table: job_postings (Jobs and referral openings posted by alumni)
CREATE TABLE IF NOT EXISTS public.job_postings (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  alumni_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  company_name TEXT NOT NULL,
  job_title TEXT NOT NULL,
  job_description TEXT NOT NULL,
  required_skills TEXT DEFAULT '',
  location TEXT DEFAULT 'Remote',
  job_type TEXT CHECK (job_type IN ('full-time', 'part-time', 'internship', 'contract')) DEFAULT 'full-time',
  experience_level TEXT CHECK (experience_level IN ('entry', 'mid', 'senior')) DEFAULT 'entry',
  is_verified BOOLEAN DEFAULT false,
  verified_by UUID REFERENCES auth.users(id),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table: referrals (Student applications to alumni job openings)
CREATE TABLE IF NOT EXISTS public.referrals (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  job_posting_id UUID REFERENCES public.job_postings(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  alumni_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  status TEXT CHECK (status IN ('pending', 'approved', 'rejected', 'submitted')) DEFAULT 'pending',
  application_message TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table: friend_requests (Student-Alumni connections)
CREATE TABLE IF NOT EXISTS public.friend_requests (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  sender_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  receiver_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  status TEXT CHECK (status IN ('pending', 'accepted', 'rejected')) DEFAULT 'pending',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(sender_id, receiver_id)
);

-- Table: messages (Direct real-time chat between users)
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  sender_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  receiver_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  content TEXT NOT NULL,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table: resumes (User resume records)
CREATE TABLE IF NOT EXISTS public.resumes (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  template TEXT DEFAULT 'default',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table: resume_sections (JSON structured data for custom sections)
CREATE TABLE IF NOT EXISTS public.resume_sections (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  resume_id UUID REFERENCES public.resumes(id) ON DELETE CASCADE NOT NULL,
  section_type TEXT CHECK (section_type IN ('personal', 'education', 'experience', 'skills', 'projects', 'extracurricular')) NOT NULL,
  content JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- 3. ENABLE ROW LEVEL SECURITY (RLS)
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_postings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friend_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resume_sections ENABLE ROW LEVEL SECURITY;

-- Profiles: Anyone can view; users can update own profile
CREATE POLICY "Public profiles are viewable by everyone" 
  ON public.profiles FOR SELECT USING (true);

CREATE POLICY "Users can insert their own profile" 
  ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update their own profile" 
  ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Job Postings: Authenticated users can view; alumni can manage their own
CREATE POLICY "Anyone can view verified jobs" 
  ON public.job_postings FOR SELECT USING (true);

CREATE POLICY "Alumni can create job postings" 
  ON public.job_postings FOR INSERT WITH CHECK (auth.uid() = alumni_id);

CREATE POLICY "Alumni can update their own job postings" 
  ON public.job_postings FOR UPDATE USING (auth.uid() = alumni_id);

CREATE POLICY "Alumni can delete their own job postings" 
  ON public.job_postings FOR DELETE USING (auth.uid() = alumni_id);

-- Referrals: Students and Alumni can view/manage their respective referrals
CREATE POLICY "Users can view referrals where they are student or alumni" 
  ON public.referrals FOR SELECT 
  USING (auth.uid() = student_id OR auth.uid() = alumni_id);

CREATE POLICY "Students can create referral requests" 
  ON public.referrals FOR INSERT 
  WITH CHECK (auth.uid() = student_id);

CREATE POLICY "Alumni and students can update referral status" 
  ON public.referrals FOR UPDATE 
  USING (auth.uid() = student_id OR auth.uid() = alumni_id);

-- Connections / Friend Requests
CREATE POLICY "Users can view their connection requests" 
  ON public.friend_requests FOR SELECT 
  USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

CREATE POLICY "Users can send connection requests" 
  ON public.friend_requests FOR INSERT 
  WITH CHECK (auth.uid() = sender_id);

CREATE POLICY "Users can update received connection requests" 
  ON public.friend_requests FOR UPDATE 
  USING (auth.uid() = receiver_id OR auth.uid() = sender_id);

-- Messages
CREATE POLICY "Users can read their own conversations" 
  ON public.messages FOR SELECT 
  USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

CREATE POLICY "Users can insert messages as sender" 
  ON public.messages FOR INSERT 
  WITH CHECK (auth.uid() = sender_id);

-- Resumes
CREATE POLICY "Users can manage their own resumes" 
  ON public.resumes FOR ALL 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can manage resume sections" 
  ON public.resume_sections FOR ALL 
  USING (
    EXISTS (
      SELECT 1 FROM public.resumes 
      WHERE resumes.id = resume_sections.resume_id AND resumes.user_id = auth.uid()
    )
  );

-- ==============================================================================
-- 4. ENABLE REALTIME REPLICATION
-- ==============================================================================

ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.friend_requests;
ALTER PUBLICATION supabase_realtime ADD TABLE public.referrals;

-- ==============================================================================
-- 5. ADMIN ACCOUNT SEED INSTRUCTIONS
-- ==============================================================================
-- 1. Register a user on the website: admin@referralbridge.com with your chosen password.
-- 2. In Supabase Dashboard -> SQL Editor, run:
--    UPDATE public.profiles SET role = 'admin', is_verified = true, trust_score = 100 
--    WHERE username = 'admin' OR id = (SELECT id FROM auth.users WHERE email = 'admin@referralbridge.com');
-- ==============================================================================


ALTER TABLE friend_requests ENABLE ROW LEVEL SECURITY;

-- Allow everyone to read, insert, and update connections for now (for testing)
CREATE POLICY "Allow all reads" ON friend_requests FOR SELECT USING (true);
CREATE POLICY "Allow all inserts" ON friend_requests FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow all updates" ON friend_requests FOR UPDATE USING (true);