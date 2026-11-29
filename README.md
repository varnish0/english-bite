# English Bite

English in small pills: a web app for learning English with a teacher, classes, homework and animated study buddies.

Live: https://english-bite.netlify.app

**Stack:** React + Vite + Tailwind · Supabase (auth + Postgres with row-level security) · Netlify (hosting + functions) · Framer Motion.

## Roles

| Role | Can do |
|---|---|
| **Student** | Joins a class with a code (`ENG-XXXX`), picks a buddy, plays lessons and homework, reviews mistakes, earns XP and a daily streak. |
| **Teacher** | Up to 4 classes with invitation codes, lesson editor (7 pill types, live preview), import lessons from any AI, Claude connector (MCP), homework (completion or graded), progress table with editable grades and common mistakes. |
| **Admin** | User control only: change roles (student ↔ teacher), block/unblock, set a new password when someone forgets theirs (the app sends no emails). No access to classes, lessons or grades. |

Everyone who signs up is a student. The admin promotes the teacher from the admin panel.

## Pill types

`info`, `mc` (multiple choice), `gap`, `order`, `match`, `listen`, `speak` (browser speech recognition — Chrome, Edge, Safari; skipped without penalty elsewhere). Content shapes: `src/lib/pills.ts`.

## Run locally

```bash
npm install
cp .env.example .env.local   # Supabase URL + publishable key
npm run dev
```

## Database

Migrations in `supabase/migrations/` (already applied to the `english-bite` project). Key ideas:

- Row-level security on every table; students only see their classes, teachers only their own data, admin only profiles.
- XP, streak and results are written only through database functions (`complete_lesson`, `complete_review`), so they can't be faked from the browser.
- Lessons are saved with `save_lesson`, which keeps pill ids so students' answer history survives edits.

## Claude connector (MCP)

`netlify/functions/mcp.mts` serves `https://english-bite.netlify.app/mcp/<token>`. The teacher gets the URL in **Import from AI → Connect to Claude** and adds it in Claude under **Settings → Connectors → Add custom connector**. Only a SHA-256 hash of the token is stored; every tool call goes through `mcp_*` database functions that resolve the token to that teacher.

Tools: `list_classes`, `list_lessons`, `get_lesson`, `create_lesson` (always a draft), `update_lesson`, `create_assignment` (published lessons only), `get_class_progress`.

## Scheduled job

`netlify/functions/keep-alive.mts` makes one tiny query a day so Supabase's free plan never pauses the project.

## Structure

```
src/
  components/      Buddy (animated mascot), shells, UI, toasts, pill icons
  lib/             supabase client, pills (types + validation), homework, speech, theme
  auth/            session + profile context, role guards
  pages/           landing & auth
  pages/student/   home, lessons, profile, join, buddy, player (+ review mode)
  pages/teacher/   classes, class detail, library, editor, import + MCP card, progress
  pages/admin/     users
netlify/functions/ mcp (Claude connector), keep-alive (daily)
supabase/migrations/
```
