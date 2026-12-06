# AlagaMart — Davao City Domestic Pets & Farm Animals Marketplace

**Presented by:** Alabata, Crist Jhon A. • Canda, Christian Jake T. • Gallenero, James L.

## Project Structure
- `public/index.html` — Complete responsive web interface (Marketplace, Customer/Admin Login & Registration, Seller Portal, Admin Panel, Handover Slip).
- `server.js` — Node.js + Express REST API connected to PostgreSQL.
- `alagamart_railway.sql` — Railway PostgreSQL database schema and seed data.
- `package.json` — Dependencies (`express`, `pg`, `bcryptjs`, `cors`, `dotenv`).

## Deploy to Railway (Step-by-Step)
1. Push this folder to a **GitHub** repository.
2. In **Railway**, create a **New Project → Deploy from GitHub repo**.
3. Click **+ New → Database → Add PostgreSQL**.
4. Open the PostgreSQL service's **Database → Query** tab and run `alagamart_railway.sql`.
5. In your Web Service **Variables**, add `DATABASE_URL` referencing `${{Postgres.DATABASE_URL}}`.
6. Railway will automatically run `npm start` (`node server.js`) and give you a live public URL!
