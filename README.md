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
node server/index.js   # API on port 5000; uses MongoDB if MONGODB_URI is reachable, otherwise JSON files
npm run dev            # web app, in a second terminal
```

General questions are answered with Gemini and live Google Search when `VITE_GEMINI_API_KEY` is set. Business figures always come from the records in the app.

> Note: `VITE_GEMINI_API_KEY` is visible to anyone using the built site. Keep real keys on a server.

## Server settings

| Variable | Meaning |
|---|---|
| `MONGODB_URI` | Database address. On the first start the sample data is copied into an empty database. |
| `SESSION_SECRET` | Long random text that signs the logins. Set it when you put the server online. |
| `OWNER_PASSWORD` | Sets the password of the platform owner `kruthikpranavtr` at start. |
| `NODE_ENV=production` | Switches off the sample password `admin` of the demo accounts (`DEMO_LOGIN=on` keeps it). |

Run the server tests with `npm test`. Add `TEST_MONGODB_URI=mongodb://...` to test a MongoDB database too.

## Put it online

[Deploy to Render](https://render.com/deploy?repo=https://github.com/kruthikpranavtr/smart-business_Kpr) reads `render.yaml` and starts the site with its server. Render asks for `OWNER_PASSWORD` (your owner password) and `MONGODB_URI` (MongoDB Atlas).
The free plan sleeps after 15 minutes without visitors, so the first page can take about a minute.
