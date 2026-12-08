# Octopus Fur — Portfolio

Next.js 14 + Tailwind v3 + Framer Motion + Supabase + Groq. Installable web app.

## Setup

```bash
npm install
cp .env.local.example .env.local
```

Fill in `.env.local`:
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase dashboard → Project Settings → API → service_role key (this project: "Commission works")
- `ADMIN_PASSWORD` — whatever password you want for `/admin`
- `ADMIN_SESSION_SECRET` — any long random string
- `GROQ_API_KEY` — from console.groq.com

```bash
npm run dev
```

## What's live

- `/` — Hero, Marquee, About, Services, Projects (live from Supabase `portfolio_projects`), Contact (links from `portfolio_social_links`)
- `/admin/login` — password gate
- `/admin` — add, edit and delete projects, upload screenshots (`octopusfur-media` bucket), generate write-ups with Groq, set the hero portrait and social links

## Data

Tables live in the shared "Commission works" Supabase project, prefixed `portfolio_*` to stay isolated from other apps in that project:
- `portfolio_projects`
- `portfolio_social_links`
