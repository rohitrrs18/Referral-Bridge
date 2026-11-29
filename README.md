# Referral Bridge 🎓
## A Verified Student-to-Career Referral Ecosystem
*Innovate India Hackathon 2026 Project*

**Referral Bridge** solves the campus-to-career gap by creating a trusted, verified pipeline between college students and alumni mentors working across leading technology organizations.

---

## 🌟 Key Features

- **🛡️ Smart Referral Trust Score™**: Evaluates alumni identity, corporate domain authentication, and referral track record (0–100 score).
- **💼 Verified Job Referrals**: Alumni post real openings at their companies; students request referrals with custom pitch notes.
- **📄 Built-in ATS Resume Builder**: Format clean, standardized student resumes and export to PDF instantly.
- **⚡ Smart Resume Analyzer**: Scans resume text for ATS keyword richness, section completeness, and action verbs.
- **💬 Real-time Peer Chat**: Secure messaging with connected alumni mentors powered by Supabase WebSockets.
- **🔒 Admin Moderation & RLS**: College T&P admins review alumni credentials and approve jobs before publication.

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, Vite 5, React Router 6 |
| **Icons & Design** | Lucide React, Custom Dark Theme Design System |
| **Database & Auth** | Supabase (PostgreSQL, Row Level Security, WebSockets) |
| **PDF Generation** | jsPDF |
| **Serverless Backend** | Node.js / Vercel Serverless Functions (`/api/*`) |
| **Deployment** | Vercel |

---

## 🚀 Quick Setup Guide (For New Supabase Users)

Since you don't have Supabase set up yet, follow these quick steps:

### 1. Create a Free Supabase Project
1. Go to [https://supabase.com](https://supabase.com) and click **Start your project** (it's 100% free).
2. Choose an organization name, give your project a name (e.g. `referral-bridge`), and set a database password.
3. Choose a region near you (e.g. *South Asia - Mumbai*) and click **Create new project**.

### 2. Set Up Database Schema
1. In your Supabase dashboard, click on **SQL Editor** from the left navigation bar.
2. Click **New Query**.
3. Open the file `supabase/schema.sql` from this project, copy its full content, and paste it into the editor.
4. Click **Run** (or `Ctrl+Enter`).
5. *Done!* All tables, security policies (RLS), and Realtime chat triggers are created.

### 3. Get Your API Keys
1. In your Supabase dashboard, go to **Project Settings** (gear icon) > **API**.
2. Copy your:
   - **Project URL** (e.g. `https://xyzcompany.supabase.co`)
   - **anon / public key** (under Project API keys)

### 4. Configure Environment
1. In the `referral-bridge` directory, copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Open `.env` and fill in your values:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key_here
   ```

---

## 💻 Running Locally

```bash
# 1. Navigate to the project directory
cd referral-bridge

# 2. Install dependencies
npm install

# 3. Start local development server
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🚢 Deploying to Vercel

1. Push this project to GitHub or use the Vercel CLI:
   ```bash
   npx vercel
   ```
2. In the Vercel Dashboard, import the repository.
3. In **Settings > Environment Variables**, add:
   - `VITE_SUPABASE_URL`: Your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY`: Your Supabase Anon Key
4. Click **Deploy**. Your app is live!

---

## 👑 Setting Up an Admin Account

1. Start the app and register a new user:
   - Email: `admin@referralbridge.com`
   - Password: `YourPassword123`
2. In the Supabase Dashboard, go to **Table Editor** > `profiles`.
3. Locate the new user row and edit the `role` column to `'admin'` and `is_verified` to `true`.
4. Refresh your browser — you now have full access to the **Admin Verification Center**!

---

## 📁 Project Directory Layout

```
referral-bridge/
├── api/
│   └── analyze-resume.js        # Vercel Serverless Function
├── src/
│   ├── components/
│   │   ├── Navbar.jsx           # Global sticky blurred navigation
│   │   └── ProtectedRoute.jsx   # Role-guarded route wrapper
│   ├── contexts/
│   │   └── AuthContext.jsx      # Supabase auth & profile context
│   ├── lib/
│   │   └── supabase.js          # Supabase client singleton
│   ├── pages/
│   │   ├── LandingPage.jsx      # Innovate India 2026 landing showcase
│   │   ├── Login.jsx            # Sign in with role routing
│   │   ├── Register.jsx         # Role-based onboarding (Student / Alumni)
│   │   ├── StudentDashboard.jsx # 8-tab comprehensive student console
│   │   ├── AlumniDashboard.jsx  # 7-tab alumni mentor console
│   │   ├── AdminDashboard.jsx   # College T&P verification center
│   │   ├── AlumniList.jsx       # Public searchable alumni directory
│   │   └── ViewProfile.jsx      # Public profile & job referral viewer
│   ├── App.jsx                  # Main router & theme provider
│   ├── index.css                # Dark glassmorphic design system
│   └── main.jsx                 # React root mounting
├── supabase/
│   └── schema.sql               # Full PostgreSQL tables, RLS & Realtime
├── vercel.json                  # SPA routing configuration
├── vite.config.js               # Vite build configuration
├── package.json                 # Node dependencies
└── README.md                    # Project documentation
```
