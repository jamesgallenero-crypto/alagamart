# AlagaMart 2.0 — Railway edition

A web-based marketplace for domestic pets and permitted farm animals in Davao City.
Original project: Crist Jhon A. Alabata • Christian Jake T. Canda • James L. Gallenero.

## What is improved

- Buyer registration, bcrypt password hashes, persistent expiring sessions with HttpOnly cookies, server-enforced buyer/seller/admin permissions and login throttling.
- Only verified, active sellers and approved listings appear in the public marketplace.
- Seller verification references, buyer contact details, reservations, and messages are scoped to authorized users.
- Seller applications, approval queue, actual animal photo uploads (optional), editing with renewed moderation, and archiving without deleting past reservations.
- Buyer reservation requests, seller confirmation/decline/completion, buyer cancellation, duplicate reservation prevention, buyer–seller messaging and reports.
- Mobile-friendly interface, optimized original images, bundled styles/icons, and clearer empty states.
- PostgreSQL schema creation at startup, readiness endpoint, pinned dependency lockfile, Dockerfile and automated API integration test.

## Deploy to Railway from GitHub

1. Extract this ZIP. Create a GitHub repository, then upload the **contents** of this folder (including Dockerfile, package.json, package-lock.json, public/, and the SQL file). Never upload your real .env or node_modules.
2. Create a Railway project at https://railway.com/. Add a PostgreSQL service. Keep the database private.
3. Add a service from your GitHub repository. Railway can build the included Dockerfile. The container starts with npm start.
4. Open the **web service** Variables tab (not PostgreSQL's Variables tab) and add:

   | Variable | Value |
   |---|---|
   | DATABASE_URL | ${{Postgres.DATABASE_URL}} |
   | NODE_ENV | production |
   | ADMIN_EMAIL | Your own administrator email |
   | ADMIN_PASSWORD | Your own long, unique password (at least 8 characters; use 16+ recommended) |

   Replace Postgres with the actual database service name if different. Do not set PORT manually; Railway supplies it. No payment API or third-party storage is required. Photos are stored in PostgreSQL and persist across deployments.

5. In the web service Settings, configure the healthcheck path **/api/health**. Set a 300-second timeout if prompted. The server starts after database initialization; the healthcheck only succeeds when PostgreSQL is reachable.
6. Deploy, then open Settings → Networking / Public Networking → Generate Domain. Open the generated HTTPS domain and sign in using the admin credentials you set.
7. After the first successful deployment, you can remove ADMIN_PASSWORD and ADMIN_EMAIL from Variables together; the administrator account is retained in PostgreSQL. Keep your password safe. To intentionally reset it, set ADMIN_EMAIL, ADMIN_PASSWORD, RESET_ADMIN_PASSWORD=true for one deployment, then remove all three again.

### Important
- This uses a clean database by default, not fake sample accounts or fabricated animal listings. To make a classroom demonstration, register your own separate buyer and seller accounts, then approve a seller and listing as admin. No real animal transaction or online payment is necessary.
- You do **not** have to run the SQL manually. The server initializes the schema safely on startup, without inserting sample records or wiping data.
- Railway hosting/database usage can incur charges depending on your account and plan; check its dashboard.
- For an existing deployment, back up the database first. The schema uses additive changes, but this version deliberately rejects legacy demo passwords and placeholder password hashes. Existing genuine bcrypt accounts remain compatible. For a legacy admin, configure the intended admin email and reset flag as described above.
- The photos are limited to 1.2 MB per listing. Larger volumes of uploaded images should move to object storage before substantial public usage.
- This is a school-project MVP, not a guarantee of legal compliance, identity verification, animal health, or payment safety. Moderators should verify actual supporting documents and permitted listings before approving them.

## Run locally

Install Node.js 22+ and PostgreSQL. Create an empty database called alagamart.
Copy .env.example to .env, fill in your own local database credentials and admin credentials.

```bash
npm ci
npm start
```

Open http://localhost:3000. For CSS changes, run npm run build.
The built CSS and local icon assets are included, so the Docker build does not need a CSS compilation step.

## Test

```bash
npm run check
npm run build
npm test
```

The integration test needs a **disposable** empty PostgreSQL database, never your live Railway database. Set TEST_DATABASE_URL to its connection string, then run npm test. Without TEST_DATABASE_URL the integration test is skipped.

Expected classroom walkthrough:
1. Register a buyer account.
2. Register a separate seller account and request seller verification.
3. Sign in as admin and verify the seller.
4. Sign in as seller, post a permitted domestic animal listing, and return to admin to approve it.
5. Sign in as buyer, filter the catalog, message the seller, and request a pickup reservation.
6. Sign in as seller, respond, accept the reservation, and complete after handover.
7. Check that the buyer's reservation status and archive history persist after reload.

## Official Railway documentation
- https://docs.railway.com/databases/postgresql
- https://docs.railway.com/deployments/healthchecks
