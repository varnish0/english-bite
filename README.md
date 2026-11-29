# 🐶 English Bite

**English in small pills.** A friendly web app for a teacher and her students to learn and review English with tiny 30–60 second exercises, homework and animated study buddies.

Live demo: https://english-bite.netlify.app

> Free to use, study and modify for **non-commercial** purposes: personal use, teachers and students, schools and other educational or non-profit organisations. See [License](#license).

---

## Features

**Students**
- Join a class with a code like `ENG-4K7P`, pick a study buddy (dog, wolf, cat or fox).
- Play lessons made of 7 kinds of *pills*: info card, multiple choice, fill the gap, order the words, match pairs, listen and type, and **speak it** (pronunciation checked word by word in the browser).
- Homework list (to do / done / late), XP, daily streak, "review my mistakes", dark mode.
- Animated buddies that react to every answer (SVG + Framer Motion).

**Teacher**
- Up to 4 classes with invitation codes.
- Lesson editor with live preview, drag to reorder, validation before publishing.
- **Import from AI:** copy a ready-made prompt into Claude, ChatGPT or Gemini and paste the JSON back.
- **Claude connector (MCP):** Claude can create draft lessons, assign homework and read class progress directly.
- Homework (completion only or graded), progress table with editable grades and the most common mistakes.

**Admin**
- User control only: change roles (student ↔ teacher), block/unblock, set a new password. No access to lessons or grades.
- The app sends **no emails**: when someone forgets their password, the admin sets a new one.

## Tech

React 19 + Vite + Tailwind CSS 4 · Supabase (auth + Postgres with row-level security) · Netlify (hosting + functions) · Framer Motion · Phosphor icons. Pronunciation and audio use the browser's own Web Speech API (free, no server).

## Run your own copy

You need free accounts on [Supabase](https://supabase.com) and [Netlify](https://netlify.com).

1. **Database.** Create a Supabase project and run the SQL files in `supabase/migrations/` in order (SQL editor, or `supabase db push`).
2. **Auth settings** (Supabase → Authentication):
   - Turn **off** "Confirm email" (the app doesn't send emails).
   - Set the Site URL to your Netlify URL.
   - Recommended: minimum password length 8 and leaked password protection on.
3. **Local run.**
   ```bash
   npm install
   cp .env.example .env.local   # fill in your Supabase URL and publishable key
   npm run dev
   ```
4. **Deploy.** Create a Netlify site from this repo and add the environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (scope: all, including Functions).
5. **Make yourself admin.** Sign up in the app, then run once in the Supabase SQL editor:
   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'YOUR_EMAIL');
   ```
   From then on, promote the teacher from the admin panel.

## Lesson format

Lessons are JSON. Each pill is `{ "type": ..., "content": {...} }`; the shapes and validation live in [`src/lib/pills.ts`](src/lib/pills.ts) and the AI prompt in [`src/lib/lessonImport.ts`](src/lib/lessonImport.ts).

```json
{
  "title": "Used to",
  "level": "B1",
  "topic": "Grammar",
  "pills": [
    { "type": "info", "content": { "title": "used to + infinitive", "body": "Past habits that are not true now.", "example": "I used to play the piano." } },
    { "type": "mc", "content": { "prompt": "She ___ live in Madrid.", "options": ["use to", "used to", "uses to"], "answer": 1 } },
    { "type": "speak", "content": { "sentence": "I used to be really shy." } }
  ]
}
```

## Claude connector (MCP)

`netlify/functions/mcp.mts` serves `https://<your-site>/mcp/<token>` (MCP Streamable HTTP). The teacher gets the URL in **Import from AI → Connect to Claude** and adds it in Claude under **Settings → Connectors → Add custom connector**.

Tools: `list_classes`, `list_lessons`, `get_lesson`, `create_lesson` (always saved as a draft), `update_lesson`, `create_assignment` (published lessons only), `get_class_progress`.

## Security

- Row-level security on every table: students only see their own classes and data, the teacher only her own, the admin only user profiles.
- XP, results and grades are written only through database functions; the browser can't write those tables directly.
- MCP tokens are random 192-bit values stored only as SHA-256 hashes; every tool call is checked inside the database. The endpoint is rate limited.
- Wrong class codes are limited to 10 per hour per user; blocked users can't submit anything.
- Security headers (CSP, no framing, HSTS, microphone allowed only for this site).
- Known limitation: scoring happens in the student's browser, so a tech-savvy student could fake a score. Fine for practice; the teacher can always adjust grades.

Found a problem? Please open an issue.

## Project structure

```
src/
  components/      Buddy (animated mascot), layouts, UI, pill icons
  lib/             Supabase client, pills (types + validation), homework, speech, theme
  auth/            session + profile, role guards
  pages/           landing & auth
  pages/student/   home, lessons, profile, join, buddy, lesson player (+ review mode)
  pages/teacher/   classes, class detail, library, editor, import + MCP card, progress
  pages/admin/     users
netlify/functions/ mcp (Claude connector), keep-alive (daily ping so Supabase never pauses)
supabase/migrations/
```

## En español

English Bite es una web para aprender inglés con "píldoras" de 30–60 segundos: clases con código de invitación, deberes, progreso, mascotas animadas, importación de lecciones desde una IA y conector para Claude. Uso libre **no comercial**: uso personal, profesores y alumnos, colegios y otras entidades educativas o sin ánimo de lucro. Para instalar tu copia sigue la sección *Run your own copy*.

## License

[PolyForm Noncommercial 1.0.0](LICENSE.md) — you may use, copy, modify and share this software for any **non-commercial** purpose. Commercial use (selling it, offering it as a paid service, etc.) is not allowed without permission.

Copyright (c) 2026 varnish0
