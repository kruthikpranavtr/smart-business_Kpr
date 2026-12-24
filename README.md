# SMARTORA

One app to run a small business: sales, stock, invoices, staff and automatic reminders.

**Try it:** https://kruthikpranavtr.github.io/smart-business_Kpr/ (no account needed; sample businesses: a shop, a restaurant with rooms, a tech company, a college and a clinic)

## What it does
- **Sales, stock, invoices, expenses, tasks, attendance, projects, staff and customers** for each business, kept apart from every other business
- A **sale takes its products out of the stock**, is added to the customer, and gives them back when it is cancelled
- **Six automation rules** react to the records: low stock makes an alert and a restock task, invoices past their due date become overdue, late tasks, big sales, big expenses and VIP customers
- **Dashboards and analytics** are worked out from the records (`src/utils/metrics.js`); no figure is fixed
- **An assistant** answers from the records and the documents of the business; it can make restock tasks and draft an order, which you approve
- **Accounts for each role** (owner, manager, staff, client, head of department, faculty, student), each with its own pages
- **Sign up** and enter your own business; CSV reports for Excel

## Where the data is
On the public page everything you enter, your account included, stays **in your browser** (localStorage). Another device does not see it, and clearing the browser data removes it.
The Express server in `server/` keeps accounts, staff, companies, courses, rooms and finance transactions in MongoDB or JSON files. Sales, stock, invoices, expenses, tasks and sign-ups are not on the server yet: they stay in the browser there too.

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

`npm test` runs the rules, the figures and the server. `npm run test:browser` uses the built site like a visitor (needs Python, `pip install playwright` and Chrome). Add `TEST_MONGODB_URI=mongodb://...` to test a MongoDB database too.

## Put it online

[Deploy to Render](https://render.com/deploy?repo=https://github.com/kruthikpranavtr/smart-business_Kpr) reads `render.yaml` and starts the site with its server. Render asks for `OWNER_PASSWORD` (your owner password) and `MONGODB_URI` (MongoDB Atlas).
The free plan sleeps after 15 minutes without visitors, so the first page can take about a minute.
