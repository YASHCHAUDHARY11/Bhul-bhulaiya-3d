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
Phone: left half is the joystick, right half drags to orbit the camera.
Desktop: WASD / arrows to run, Q / E or mouse drag to orbit.

## Scoring
Diya +10, meeting +20 each, Chai Boost or swap +5, banana or freeze -5.
Ties: more diyas, then less distance walked.
