# Bhul Bhulaiya: Find Each Other

## Run locally
1. `cp .env.example .env` and paste your Supabase Project URL and anon/publishable key.
2. `npm install && npm run dev`
Without keys it runs in demo mode: use two windows of one browser, side by side.

## Deploy on Vercel
1. Push this folder's contents to a GitHub repo.
2. In Vercel: Add New → Project → import the repo (preset: Vite).
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under Environment Variables, then Deploy.
If you add or change them later, redeploy.

## Controls
Phone: touch the left half or bottom to walk; drag elsewhere (or with a second finger) to look; flick to turn 90°.
Desktop: WASD / arrows, drag with the mouse to look.
