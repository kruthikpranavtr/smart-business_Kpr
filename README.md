# SMARTORA

Smart business and institution automation platform, with portals for colleges, hotels and companies.

## Features
- Role-based dashboards (platform, department, staff, faculty, HOD, student)
- Attendance, finance, invoices, inventory, tasks and reports pages
- AI assistant with a local fallback when no Gemini key is set

## Tech stack
React 18, Vite, Tailwind CSS, Chart.js, Express, MongoDB (Mongoose)

## Run locally
```bash
npm install
node server/index.js   # API on port 5000, needs MongoDB (MONGODB_URI)
npm run dev            # web app, in a second terminal
```

General questions are answered with Gemini and live Google Search when `VITE_GEMINI_API_KEY` is set. Business figures always come from the records in the app.

> Note: `VITE_GEMINI_API_KEY` is visible to anyone using the built site. Keep real keys on a server.
