# LeadGen frontend

React + Vite + Tailwind. One page: log in, type "Dental clinics in Austin", download the CSV when the search finishes.

## Local development
    npm install
    npm run dev          # http://localhost:5173 ; /api is proxied to the API on http://127.0.0.1:8000

## Deploy on Vercel
1. Push this folder to its own GitHub repo.
2. Vercel -> Add New -> Project -> import the repo (framework: Vite, defaults are fine).
3. Environment variable: `VITE_API_URL` = your Render API URL, e.g. `https://leadgen-api.onrender.com`
4. Deploy. Then add the Vercel URL to the API's `ALLOWED_ORIGINS` on Render.
