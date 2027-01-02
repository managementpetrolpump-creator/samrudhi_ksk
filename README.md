# Samrudhi KSK

Petrol pump management application built with Next.js App Router, React, TypeScript, MongoDB, and Mongoose. It supports owner and supervisor workflows for meter readings, daily collections, deposits, employees, salaries, and reports.

## Project layout

```text
src/
  app/                 Next.js route entry points and HTTP route handlers
    api/               API adapters for business operations
    owner/             Owner application routes
    supervisor/        Supervisor application routes
  components/          Shared layout and UI primitives
  features/            Feature-owned UI and schemas
    auth/               Login UI
    daily-records/      Daily entry UI and input schemas
    deposits/           Deposit UI and input schemas
    employees/          Employee management UI
    reports/            Report UI and response schema
    ...                 Dashboard, fuel, salary, settings, and user features
  server/               Server-only authentication, database, and models
    db/                 MongoDB connection
    models/             Mongoose schemas and persistence models
    services/           Transactional use cases and login throttling
  lib/                  Shared calculations, formatting, and environment config
tests/
  unit/                 Business logic and configuration tests
  integration/          Replica-set transaction and rate-limit tests
scripts/               Local database and initial-owner utilities
public/                Static assets
```

Keep route handlers focused on HTTP concerns, feature UI and schemas together in `features`, reusable layout/UI in `components`, backend-only code in `server`, and shared pure utilities in `lib`. Keep secrets and runtime configuration in environment variables; never commit `.env.local`.

## Requirements

- Node.js 20.19 or later
- npm
- MongoDB (Atlas or another secured MongoDB deployment)

## Local setup

1. Install the locked dependencies:

   ```sh
   npm ci
   ```

2. Copy `.env.example` to `.env.local` and configure `MONGODB_URI`, `JWT_SECRET`, owner credentials, Owner/Supervisor mobile login numbers, and the actual opening balances. Keep each mobile number matched to its role and use the existing database password for that account. Use a unique random `JWT_SECRET` with at least 32 characters.
3. If you need a temporary local database, start it in a separate terminal with `npm run start-local-mongo`, then set `MONGODB_URI` to the URI it prints. It starts a single-node replica set for transaction support, but its data is in-memory and is lost when the process stops; do not use it for production.
4. Create the initial owner and pump settings:

   ```sh
   npm run create-owner
   ```

   The setup utility only creates the owner if one does not already exist. It will not reset existing users or balances.
5. Start the development server:

   ```sh
   npm run dev
   ```

6. Open `http://localhost:3000`. The root route redirects to `/owner/login`; sign in with the configured mobile number and the existing password for the selected Owner or Supervisor account. The login screen allows switching roles, and `/supervisor/login` is available directly.

## Quality checks and production build

```sh
npm run lint
npm run typecheck
npm test
npm run check
npm run build
npm start
```

`npm run check` runs lint, TypeScript checking, unit tests, and MongoDB replica-set integration tests. `npm run build` creates the optimized Next.js production build. Set production environment variables in the hosting platform and use HTTPS; secure auth cookies are enabled automatically in production unless explicitly overridden.

## Android APK

The Android app is a secure WebView shell for the deployed application; the Next.js server and MongoDB remain hosted and must be reachable over HTTPS. The default build points to `https://samrudhi-ksk.vercel.app/`, whose `/api/health` endpoint must report `{"status":"ok"}` before use.

1. Install Android Studio with Android SDK Platform 35 and a supported JDK (17 or later).
2. From the `android` directory, build the debug APK:

   ```sh
   .\gradlew.bat assembleDebug
   ```

   The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.
3. To build for a different HTTPS deployment, pass its URL:

   ```sh
   .\gradlew.bat assembleDebug -PappUrl=https://your-production-domain/
   ```

The shell keeps navigation on the configured deployment inside the app, opens external HTTPS links in the browser, retains WebView cookies for login sessions, and provides a retry screen when the server cannot be reached. Debug APKs are signed with a development key and are not suitable for Play Store release; configure a private release signing key before distributing a release build. Do not put database credentials or application secrets in the Android project.

## Application boundaries

- Owner routes and owner-only API operations require an Owner session.
- Supervisors can enter daily records and deposits and manage salary records; Owner-only operations remain restricted to the Owner.
- Daily-record and deposit APIs validate input and calculate money on the server in integer paise.
- Daily closing and deposits use MongoDB transactions; authentication limits failed attempts per login identifier/role.
- `GET /api/health` checks for a transaction-capable MongoDB deployment and can be used as a hosting-platform readiness endpoint.
- Owners and supervisors can manage per-litre fuel buying and selling prices. Stock is not shown as a fabricated estimate.
- Fuel Management records bulk deliveries by fuel type, supplier, litres and buying rate; received fuel increases available stock. Daily meter readings deduct litres sold. Tank dips use the supplied IOCL 20 KL calibration for both fuels by default; owners and supervisors can save custom charts, with dip readings interpolated between adjacent points and out-of-range measurements rejected. Dip counts and variances are recorded in Audit History.
- The Fuel Sales & Indian Oil Accounts page shows daily retail sales, a separate pump-account opening balance and money-in ledger, and Indian Oil entries for supplier payments, commission credits, log charges, and EMI. Log charges and EMI have separate totals and are excluded from supplier-payment/commission totals and profit/loss; pump-account changes are audited.
- Online collections are tracked separately and do not affect counter cash.

## Production deployment checklist

### Vercel deployment

1. Create a MongoDB Atlas M0 or higher cluster in a region close to the selected Vercel region. Create a database user with read/write access only to `samrudhi_ksk`, then allow the Vercel deployment network through the Atlas IP access rules.
2. Import this repository into Vercel or run `npx vercel`.
3. Set these Vercel environment variables for Production:
   - `MONGODB_URI` - the complete Atlas `mongodb+srv://` connection string
   - `JWT_SECRET` - a new random string of at least 32 characters
   - `APP_TIMEZONE=Asia/Kolkata`
   - `AUTH_COOKIE_SECURE=true`
   - `DEMO_LOGIN_ENABLED=false`
   - `OWNER_NAME`
   - `OWNER_USERNAME`
   - `OWNER_PASSWORD`
   - `OWNER_LOGIN_PHONE`
   - `SUPERVISOR_LOGIN_PHONE`
   - `SUPERVISOR_USERNAME` (defaults to the supervisor mobile number)
   - `INITIAL_MS_READING`
   - `INITIAL_HSD_READING`
   - `INITIAL_COUNTER_CASH`
4. Deploy, open `/api/health`, and confirm it reports a healthy transaction-capable database.
5. Create the owner with the deployment command or a one-time secure setup environment. Do not run the demo seed script against a live database.

The login screen uses the configured Owner or Supervisor mobile number and that account's existing database password. Demo OTP authentication is retained for local testing only, is disabled unless `DEMO_LOGIN_ENABLED=true`, and must never be enabled on a public production deployment. The APK displays the same hosted login page and does not have separate credentials.

This repository is structured for maintainable deployment, but it is not a certified accounting product. Before using it for live financial records:

- Use a managed MongoDB deployment with private network access, least-privilege credentials, and tested backup/restore procedures.
- Enable managed backups/point-in-time recovery in the MongoDB provider and perform a restore test; application code cannot enable provider-side backups.
- Set a unique secret and HTTPS; do not use development credentials or the in-memory database.
- Connect `/api/health` to the hosting provider's health check and configure operational monitoring and alerting.
- Keep MongoDB transactions enabled on the deployment. Daily closing and cash deposit updates now execute in transactions; test the deployment's replica-set behavior and financial correction workflow before relying on it financially.
- Confirm business rules for credit sales, expenses, shortages/overages, refunds, and skipped-day meter readings.
- Test restore, deployment, and role permissions with the real production environment before onboarding users.

## Main routes

- `/owner/login`, `/supervisor/login`
- `/owner/dashboard`, `/supervisor/dashboard`
- `/supervisor/daily-entry`, `/supervisor/deposits`
- `/owner/daily-records`, `/owner/meter-readings`, `/owner/deposits`
- `/owner/cashbook`, `/supervisor/cashbook`
- Indian Oil payment and separate commission-credit history is available in Cashbook & Accounts for Owners and Supervisors.
- `/owner/fuel-management`, `/owner/stock`, `/supervisor/fuel-management`, `/supervisor/stock`
- `/owner/employees`, `/supervisor/employees`
- `/owner/salaries` (Owner only)
- `/owner/reports`, `/owner/settings`, `/owner/users`, `/owner/audit`
