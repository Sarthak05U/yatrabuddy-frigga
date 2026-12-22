#1 : Checking corner cases in `Trip.js` and error handling

Once the basic backend models and routes were up, I asked CodeZero to look over `Trip.js` and the error-handling flow to spot edge cases I might have missed.

That review (plus follow-up tests in `tests/api.integration.js` and commit `96ef6922`) caught a handful of real bugs and guardrails:

- **Dates on partial updates:** Validating `endDate >= startDate` wasn't just a `POST` problem — a `PATCH /api/trips/:id` with only `{ endDate: '2026-12-20' }` also had to be checked against the saved `startDate` inside Mongoose's `pre('validate')` hook.
- **Messy tags:** Tags like `['Heritage', ' ', 'HERITAGE']` needed trimming, lowercasing, removing blanks, and deduplicating down to `['heritage']`.
- **Bad input & empty patches:** Made sure negative `estimatedCostINR` values, empty `PATCH {}` bodies, and malformed MongoDB `ObjectId` params return `400 VALIDATION_ERROR` instead of slipping through or crashing with a `500`.
- **Not trusting client totals:** Recomputing `totalEstimatedCostINR` on the server on every create and update, and ignoring client-sent `totalEstimatedCostINR` or `generationSource` fields during `PATCH`.
- **Auth & cross-user checks:** Locking down missing/bad tokens (`401`), duplicate signup (`409 EMAIL_EXISTS`), wrong passwords (`401 INVALID_CREDENTIALS`), and one user reading or deleting another user's trip (`403 FORBIDDEN`).
- **Gemini going sideways:** Mapping malformed JSON from Gemini to `502 AI_INVALID_RESPONSE` without leaking stack traces, and keeping whatever the user typed inside the frontend modal so they can fall back to creating a manual trip.
- **Test DB safety check:** Refusing to call `dropDatabase()` in test hooks unless `mongoose.connection.name.endsWith('_test')`.

#2 : The Jest "exceeded time limit" error that wasn't MongoDB

This one ate a decent chunk of debugging time. When I ran `npm test`, `tests/api.integration.test.js` kept dying in `beforeAll` with Jest's 5-second timeout, and `afterAll` would hang too when the connection hadn't opened.

When I checked with CodeZero, its first suggestion was reasonable: make sure MongoDB was actually running and that `TEST_MONGO_URI` pointed to a reachable test database, because the snippet didn't give enough info to tell if the service was down or the URI was wrong.

So I tested MongoDB straight from plain `node -e` instead of guessing:

```text
CONNECTED in 54 ms, db: yatrabuddy_test readyState: 1
DROPPED in 62 ms
```

Loading `./src/app` before calling `mongoose.connect()` also connected right away in plain Node. So MongoDB, my URI, and my app code were fine.

Next I bumped the Jest hook timeout from `5000` to `15000` ms (keeping `serverSelectionTimeoutMS: 5000`) and guarded `afterAll` on `readyState`. That finally stopped Jest from hiding the real error under a generic timeout:

```text
MongooseServerSelectionError: Missing required sub-document 'driver' in the client metadata document
```

A few quick sanity checks followed:

- Running with `NODE_OPTIONS=--no-experimental-require-module` still hit the exact same error.
- Running a tiny standalone Jest probe on `mongodb`'s `LimitedSizeDocument` and `BSON.serialize(d.document)` produced valid `{ driver: { name: 'nodejs', version: '7.9.1' } }` bytes with `uint8Match: true`.
- That pinned the mismatch down to Jest `30.5.2`'s VM sandbox colliding with `mongodb` `7.9.1` during the live connection handshake.

Rather than downgrading Mongoose right before the deadline, I split the test scripts in `backend/package.json`:

- Kept Jest for the unit suites (`tests/budgetCalculator.test.js` and `tests/aiService.test.js` — 12 tests, already green).
- Moved the Supertest integration suite to Node 22's built-in `node --test` runner (`tests/api.integration.js` — 5 tests), using `node:assert/strict` and a small `require.cache` stub for `aiService.generateItinerary` before loading `src/app.js`.

After that, `npm test` ran both suites cleanly with zero hangs.

#3 : Git Push Protection (`GH013`), `node_modules` bloat, and a stalled rewrite

When I tried to push (`git push -u origin master`), GitHub rejected the whole push with `GH013` because an early commit (`4ba9ec42` before rewriting history) had tracked `backend/.env` with a Gemini/GCP API key on line 6.

Worse, the push output said `Enumerating objects: 9728` (`14.03 MiB`). Checking `git rev-list --all --objects` showed `backend/node_modules/` had also slipped into an earlier commit.

Instead of clicking GitHub's unblock-secret link, I scrubbed the history locally:

1. Backed up my local `backend/.env` outside the repo (`~/.yatrabuddy-env.bak`).
2. Ran `git filter-branch --force --index-filter` — and the first try immediately failed with `Cannot rewrite branches: You have unstaged changes.` because my `.gitignore` edits weren't committed yet.
3. Committed `.gitignore` (`131b0b9`) so the working tree was clean, then ran `filter-branch` again to strip `backend/.env`, `frontend/.env`, `node_modules/`, and `dist/` from every commit.
4. Verified `git log --all --stat -- backend/.env frontend/.env` and the `node_modules/` object check both came back empty.
5. Cleared `refs/original`, expired the reflog, ran `git gc --prune=now`, checked that local `backend/.env` was still on disk and matched `.gitignore`, and deleted `~/.yatrabuddy-env.bak`.
6. Also cleaned up duplicate lines in `.gitignore` and removed `backend/.env.example` / `frontend/.env.example` from it so evaluators can still see the template files on GitHub.

*(Because history was rewritten, pre-rewrite commit hashes like `4ba9ec42` won't exist in the pushed `master` branch.)*

#4: Quick frontend fixes before pushing

- **JSX in a `.js` file:** Vite (`v8.4.5`) threw `[plugin:vite:oxc] Unexpected JSX expression` on `src/context/AuthContext.js` — renamed it to `.jsx`.
- **Fast Refresh ESLint error:** `react-refresh/only-export-components` flagged exporting both `AuthProvider` and `useAuth` from the same file, so I moved `AuthContext` and `useAuth` into `src/context/useAuth.js`.
- **New `react-hooks/set-state-in-effect` rule:** `npm run lint` flagged synchronous `setState` calls inside `useEffect` in `AuthContext.jsx`, `AuthPage.jsx`, `DashboardPage.jsx`, and `TripDetailPage.jsx`. I switched `AuthPage` to remount via route `key` props in `App.jsx` and derived `loading` states from `verifiedToken !== token`, `loadedKey !== queryKey`, and `loadedId !== id` instead of setting `loading` synchronously inside effects.
- **Blank screen in `<BrowserRouter>`:** DevTools showed `Invalid hook call` and `Cannot read properties of null (reading 'useRef')` inside pre-bundled `react-router-dom`. Adding `resolve.dedupe: ['react', 'react-dom']` and `optimizeDeps.include: ['react', 'react-dom', 'react-router-dom']` in `frontend/vite.config.js`, deleting `node_modules/.vite`, and restarting with `npm run dev -- --force` fixed it immediately.

#What I'd do differently next time

- Set up `.gitignore` *before* the very first `git add .` so `.env` and `node_modules/` never touch Git history in the first place.
- In Jest integration tests, always keep the hook timeout higher than Mongoose's `serverSelectionTimeoutMS` so connection errors actually show up instead of getting buried as a generic 5-second timeout.
- Run `npm run lint` after every couple of components instead of waiting until the whole frontend is wired up.