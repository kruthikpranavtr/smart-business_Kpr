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

> Note: `VITE_GEMINI_API_KEY` is visible to anyone using the built site. Keep real keys on a server.
