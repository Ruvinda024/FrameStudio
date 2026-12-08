# FrameStudio – Quick Start (Windows)

1. MySQL run කරන්න (WAMP green, හෝ `docker compose up -d`).
2. MySQL console එකේ (root):
   ```sql
   CREATE DATABASE IF NOT EXISTS framestudio_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER IF NOT EXISTS 'framestudio_user'@'localhost' IDENTIFIED BY 'FrameStudioLocal2026!';
   CREATE USER IF NOT EXISTS 'framestudio_user'@'127.0.0.1' IDENTIFIED BY 'FrameStudioLocal2026!';
   GRANT ALL PRIVILEGES ON framestudio_db.* TO 'framestudio_user'@'localhost';
   GRANT ALL PRIVILEGES ON framestudio_db.* TO 'framestudio_user'@'127.0.0.1';
   FLUSH PRIVILEGES;
   ```
3. Project folder එකේ terminal එකේ:
   ```
   npm run install:all
   npm run db:setup
   npm run dev
   ```
4. Browser: http://localhost:5173  (API: http://localhost:5000/api/health)
5. Admin: /register එකෙන් account එකක් හදලා, MySQL එකේ:
   ```sql
   UPDATE users SET role='super_admin', is_email_verified=1 WHERE email='ඔයාගේ-email';
   ```
   ආයෙ login වෙලා /admin යන්න.

Payments / Google login / Email / Cloudinary වැඩ කරන්න server/.env එකේ ඒ keys දාන්න ඕන.

## අලුත් UI (Bootstrap + Framer Motion)
- Home page: cinematic hero slideshow, floating photo collage, marquee, counters, "Why FrameStudio" section
- සියලු pages: scroll reveal, page transitions, scroll progress bar, hover animations, gold cursor glow
- Admin: animated KPI cards, panel fade-in, hover effects
- Styles: `client/src/styles/creative.css` | Components: `client/src/components/common/` (Reveal, Counter, Marquee, ...)
- Images Unsplash වලින් load වෙනවා, ඒ නිසා internet එක ඕන.

## Email (SMTP) setup — Gmail
1. Google Account → Security → **2-Step Verification** ON කරන්න.
2. https://myaccount.google.com/apppasswords → App password එකක් හදන්න (අකුරු 16ක්, spaces නැතුව).
3. `server/.env` එකේ පරණ `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` lines 6 ඉවත් කරලා (හෝ # දාලා) මේවා දාන්න:
   ```
   SMTP_SERVICE=gmail
   SMTP_USER=yourname@gmail.com
   SMTP_PASS=abcdefghijklmnop
   EMAIL_FROM="FrameStudio <yourname@gmail.com>"
   ```
4. Server restart කරන්න (`Ctrl+C` → `npm run dev`).
5. Admin → **Email Automation**: SMTP status "Connected" වෙන්න ඕන.
6. පරණ failed emails: table එකේ **Retry** button (හෝ "Retry Now"). "Process Queue" එකෙන් pending ඒවා විතරයි යවන්නේ.
