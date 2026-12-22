# YatraBuddy

YatraBuddy is a full-stack MERN travel planner built around Indian trips. You can generate day-by-day itineraries in INR with Gemini AI, build or edit plans manually, track estimated spend against a target budget, and view the whole trip as an interactive route map instead of a wall of form inputs.

## Features

- **Auth & Per-User Isolation:** JWT-based register/login (`POST /api/auth/register`, `POST /api/auth/login`) with ownership checks so users only see and edit their own trips (`403 FORBIDDEN` on cross-user access).
- **AI + Manual Trip Planning:** Generate structured itineraries via Gemini (`POST /api/trips/generate`) or create trips manually. If the Gemini key is missing, rate-limited, times out, or returns invalid JSON, the modal keeps everything you typed and lets you switch straight to manual creation.
- **Server-Side INR Budget Math:** `totalEstimatedCostINR` is recomputed on the backend during create and update requests. Any client-supplied total or `generationSource` field is ignored on `PATCH`.
- **Interactive Route Map & Editor:** Trip pages open in **Route Map** view (day switcher rail, numbered travel-mode pins, dashed connectors, expandable notes, and Google Maps search links) and toggle cleanly to **Edit Plan** for modifying days, times, modes, and costs.
- **Search & Tag Filtering:** Debounced search and clickable tag chips backed by `GET /api/trips?tag=...&search=...`.
- **Desi Theme:** Custom CSS variable theme ("Utsav & Yatra") using saffron, kumkum, rani pink, peacock teal, and royal indigo over a warm ivory jaali-dotted canvas with `Yatra One` and `Plus Jakarta Sans`.

## Tech Stack

- **Frontend:** React, Vite (`v8.4.5`), React Router, ESLint, custom CSS
- **Backend:** Node.js (`v22.13.1`), Express, Mongoose (`9.13.6`), MongoDB (`7.9.1`)
- **AI:** Google Gemini API with structured JSON validation and fallback error handling
- **Testing:** Jest (`30.5.2`) for unit tests + Node native `node --test` and Supertest for API integration tests

## Folder Structure

```text
yatrabuddy/
├── backend/
│   ├── src/
│   │   ├── config/         # Env loading & validation
│   │   ├── controllers/    # Express handlers
│   │   ├── middleware/     # JWT auth & error handler
│   │   ├── models/         # Mongoose User & Trip models
│   │   ├── routes/         # Auth & trip route definitions
│   │   ├── scripts/        # Demo seed script
│   │   └── services/       # Auth, Trip, and Gemini AI services
│   ├── tests/
│   │   ├── budgetCalculator.test.js   # Jest unit suite
│   │   ├── aiService.test.js          # Jest unit suite
│   │   └── api.integration.js         # Native node --test + Supertest suite
│   ├── .env.example
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── api/            # Fetch wrapper & ApiError class
│   │   ├── components/     # Navbar, BudgetBar, TripFormModal, ItineraryRouteMap, ItineraryDayEditor
│   │   ├── context/        # AuthContext.jsx & useAuth.js
│   │   ├── pages/          # AuthPage, DashboardPage, TripDetailPage
│   │   └── utils/          # INR, date, tag & cost helpers
│   ├── .env.example
│   ├── vercel.json         # SPA fallback rewrite for client routes
│   └── vite.config.js      # React dedupe + /api dev proxy
└── docs/
    └── code0-log.md        # Build notes, CodeZero usage & debugging log
```

## Getting Started Locally

### Prerequisites

- Node.js 22+
- Local MongoDB running on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas URI)
- Optional: Gemini API key if you want live AI itinerary generation

### 1. Clone the repo

```bash
git clone [https://github.com/Sarthak05U/yatrabuddy-frigga.git](https://github.com/Sarthak05U/yatrabuddy-frigga.git)
cd yatrabuddy-frigga
```

### 2. Backend setup

```bash
cd backend
npm install
cp .env.example .env
```

Set your local values inside `backend/.env` (keep real secrets out of Git):

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/yatrabuddy
JWT_SECRET=replace-with-a-random-local-secret
GEMINI_API_KEY=optional-gemini-api-key
```

Seed the demo user and sample trips, then start the API:

```bash
npm run seed
npm run dev
```

The backend runs on `http://localhost:5000`.

Demo credentials created by `npm run seed`:

- **Email:** `demo@yatrabuddy.in`
- **Password:** `DemoPassword123`
- Includes sample trips for Hampi (under budget) and Jaipur (over budget).

### 3. Frontend setup

Open a second terminal from the repo root:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Leave `VITE_API_URL` blank in local dev—Vite proxies `/api` requests to `http://localhost:5000`. Open `http://localhost:5173`.

## API Endpoints

| Method | Endpoint | Auth | What it does |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Create a user account and return a JWT |
| `POST` | `/api/auth/login` | Public | Log in and return a JWT |
| `GET` | `/api/auth/me` | Bearer | Get the signed-in user |
| `GET` | `/api/trips` | Bearer | List owned trips (supports `?tag=` and `?search=`) |
| `POST` | `/api/trips` | Bearer | Create a manual trip |
| `POST` | `/api/trips/generate` | Bearer | Generate and save a Gemini itinerary |
| `GET` | `/api/trips/:id` | Bearer | Fetch one owned trip |
| `PATCH` | `/api/trips/:id` | Bearer | Update trip fields/days and recompute total cost |
| `DELETE` | `/api/trips/:id` | Bearer | Delete an owned trip |

Error responses follow a consistent format:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable error message",
    "details": []
  }
}
```

## Tests, Linting & Build

```bash
# Backend: 12 Jest unit tests + 5 native node --test integration tests
cd backend && npm test

# Frontend: ESLint + production build
cd frontend && npm run lint && npm run build
```

A quick note on tests: `tests/api.integration.js` runs with Node 22's built-in `node --test` instead of Jest 30 because of a live MongoDB handshake issue inside Jest's VM sandbox (`Missing required sub-document 'driver' in the client metadata document`). Full breakdown is in [`docs/code0-log.md`](docs/code0-log.md).

## Deployment Notes

- **Database:** MongoDB Atlas (seed using `MONGO_URI=... npm run seed`)
- **Backend:** Render (or similar Node host) — Root Directory `backend`, Build `npm install`, Start `npm start`, with `MONGO_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, and `NODE_ENV=production` configured
- **Frontend:** Vercel — Root Directory `frontend`, Build `npm run build`, Output `dist`, `VITE_API_URL` set to the backend origin (no trailing slash). `frontend/vercel.json` rewrites client routes to `/index.html` so refreshing `/login` or `/trips/:id` works properly.

## Engineering Log

See [`docs/code0-log.md`](docs/code0-log.md) for how I used CodeZero during development, the corner cases we caught, the Jest timeout/MongoDB debugging trail, the Git Push Protection cleanup, and the frontend fixes.
