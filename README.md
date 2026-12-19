# NotesMarket — Study. Share. Earn.

An AI-powered student notes marketplace built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Supabase (Auth, PostgreSQL, Storage, RLS)**, **Google Gemini API**, and a **Razorpay-ready** Indian payment architecture.

---

## Features

- **Landing Page & Marketplace (`/`, `/explore`)**: Search, subject pills, university/course/semester/price/rating filters, pagination, trending & recently uploaded notes.
- **Authentication & Student Profiles (`/login`, `/signup`, `/forgot-password`, `/reset-password`)**: Google OAuth, Email/Password, email verification, password reset, and protected routes via Next.js middleware.
- **PDF Upload & Gemini AI Verification (`/upload`, `/verification/[id]`)**:
  - Uploads PDFs to a private Supabase Storage bucket (`notes-pdfs`).
  - Extracts text server-side with `unpdf` and evaluates semantic relevance against title, description, subject, course, and semester using Google Gemini AI.
  - Produces a structured JSON report (`relevance_score`, `title_match`, `description_match`, `subject_match`, `semester_match`, `detected_topics`, `irrelevant_topics`, `content_summary`, `quality_issues`, `verification_status`, `reason`).
  - Unreadable/corrupted PDFs or low-relevance uploads are never auto-published.
- **My Library & Signed PDF Delivery (`/my-library`, `/api/notes/[id]/access`)**: Paid and free PDFs are served only via short-lived (120s) server-generated signed URLs after verifying authorization.
- **Ratings, Reviews & Favorites (`/notes/[id]`, `/favorites`)**: 1–5 star reviews (restricted to users who accessed the note, 1 review per user per note) and favorites.
- **Razorpay-Ready Checkout (`/api/payments/create-order`, `/api/payments/verify`, `/api/payments/webhook`)**: Server-side order creation and HMAC-SHA256 signature/webhook verification.
- **AI Study Assistant (`/assistant`, `/api/assistant`)**: Summarize notes, explain difficult concepts simply, generate important exam questions, MCQs, revision notes, or ask custom Q&A grounded in accessible PDFs.
- **Admin Panel (`/admin`, `/admin/ai-review`)**: Protected by the `admin_roles` database table. Platform metrics, reports moderation, user ban/unban, and AI verification decision overrides.

---

## 1. Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

Required variables:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only — never expose in client code)
- `GEMINI_API_KEY` (server-only — never prefix with `NEXT_PUBLIC_`)
- `NEXT_PUBLIC_APP_URL` (`http://localhost:3000` locally, or your Vercel URL in production)

Optional (for paid notes checkout):
- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`
- `NEXT_PUBLIC_RAZORPAY_KEY_ID`

---

## 2. Supabase Setup

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase Dashboard and run the entire migration file:
   - [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql)
   This creates all 11 tables, indexes, triggers, Row Level Security (RLS) policies, and the `notes-pdfs` (private) and `avatars` (public) storage buckets.
3. **Authentication Providers**:
   - In **Authentication → URL Configuration**, add `http://localhost:3000/auth/callback` (and `https://your-domain.vercel.app/auth/callback`) to **Redirect URLs**.
   - In **Authentication → Providers**, enable **Email** and **Google** (add your Google OAuth Client ID & Secret).
4. **Grant Admin Access**:
   Sign up with your admin account first, then run in Supabase SQL Editor:
   ```sql
   insert into public.admin_roles (user_id, role)
   values ('<YOUR_USER_UUID>', 'super_admin');
   ```

---

## 3. Google Gemini API Setup

1. Visit [Google AI Studio](https://aistudio.google.com/) and create an API key.
2. Add `GEMINI_API_KEY=your-key` and `GEMINI_MODEL=gemini-2.5-flash` to `.env.local` (and Vercel Environment Variables).

---

## 4. Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## 5. Deploy to Vercel

1. Push this repository to GitHub/GitLab/Bitbucket.
2. Import the project in [Vercel](https://vercel.com).
3. Add all environment variables from `.env.example` in Vercel **Project Settings → Environment Variables**.
4. Set `NEXT_PUBLIC_APP_URL` to your production Vercel URL and add `https://<your-vercel-domain>/auth/callback` to Supabase **Redirect URLs**.
5. Deploy!
