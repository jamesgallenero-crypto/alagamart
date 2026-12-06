require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL && !process.env.DATABASE_URL.includes('localhost')
    ? { rejectUnauthorized: false }
    : false
});

const fs = require('fs');
if (process.env.DATABASE_URL) {
  const sql = fs.readFileSync(path.join(__dirname, 'alagamart_railway.sql'), 'utf8');
  pool.query(sql)
    .then(() => console.log('AlagaMart tables & seed data ready!'))
    .catch((err) => console.error('SQL init error:', err.message));
}

// Health check
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// Register Customer
app.post('/api/auth/register', async (req, res) => {
  const { full_name, email, password, phone, davao_district } = req.body;
  if (!full_name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  try {
    const hash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, role, phone, davao_district)
       VALUES ($1, LOWER($2), $3, 'buyer', $4, $5)
       RETURNING id, full_name, email, role, phone, davao_district`,
      [full_name, email, hash, phone || null, davao_district || 'Matina']
    );
    res.status(201).json({ user: result.rows[0] });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Email already registered.' });
    res.status(500).json({ error: err.message });
  }
});

// Login (Customer or Admin)
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await pool.query(
      `SELECT u.*, sp.id AS seller_id, sp.verification_status
       FROM users u
       LEFT JOIN seller_profiles sp ON sp.user_id = u.id
       WHERE LOWER(u.email) = LOWER($1)`,
      [email]
    );
    const user = result.rows[0];
    if (!user) return res.status(401).json({ error: 'Invalid email or password.' });
    if (user.account_status === 'suspended') return res.status(403).json({ error: 'Account is suspended.' });

    const ok = await bcrypt.compare(password, user.password_hash).catch(() => false);
    if (!ok && password !== user.password_hash) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    delete user.password_hash;
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Public Listings (Approved)
app.get('/api/listings', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT l.*, sp.business_name, sp.verification_status, sp.contact_number
       FROM animal_listings l
       JOIN seller_profiles sp ON sp.id = l.seller_id
       JOIN users u ON u.id = sp.user_id
       WHERE l.approval_status = 'approved' AND u.account_status = 'active'
       ORDER BY l.created_at DESC`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create Listing (Seller)
app.post('/api/listings', async (req, res) => {
  const { seller_id, title, category, breed, age_label, sex_or_count, price_php, davao_location, health_details, image_url } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO animal_listings (seller_id, title, category, breed, age_label, sex_or_count, price_php, davao_location, health_details, image_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [seller_id, title, category, breed, age_label, sex_or_count || 'Available', price_php, davao_location, health_details, image_url || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update Listing (Seller)
app.put('/api/listings/:id', async (req, res) => {
  const { title, breed, age_label, price_php, health_details } = req.body;
  try {
    const result = await pool.query(
      `UPDATE animal_listings
       SET title = $1, breed = $2, age_label = $3, price_php = $4, health_details = $5
       WHERE id = $6 RETURNING *`,
      [title, breed, age_label, price_php, health_details, req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin Approve/Reject Listing
app.patch('/api/listings/:id/status', async (req, res) => {
  const { approval_status, approved_by } = req.body;
  try {
    const result = await pool.query(
      `UPDATE animal_listings SET approval_status = $1, approved_by = $2 WHERE id = $3 RETURNING *`,
      [approval_status, approved_by || null, req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Reservations
app.post('/api/reservations', async (req, res) => {
  const { listing_id, buyer_id, buyer_name, buyer_contact, pickup_date, notes } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO reservations (listing_id, buyer_id, buyer_name, buyer_contact, pickup_date, notes)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [listing_id, buyer_id || null, buyer_name, buyer_contact, pickup_date, notes || '']
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/reservations/:id/status', async (req, res) => {
  const { status } = req.body;
  try {
    const result = await pool.query(
      `UPDATE reservations SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
      [status, req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Seller Application & Admin Verification
app.post('/api/sellers', async (req, res) => {
  const { user_id, business_name, davao_district, contact_number, verification_doc_ref } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO seller_profiles (user_id, business_name, davao_district, contact_number, verification_doc_ref)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [user_id, business_name, davao_district, contact_number, verification_doc_ref]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/sellers/:id/verify', async (req, res) => {
  const { verification_status, reviewed_by } = req.body;
  try {
    const result = await pool.query(
      `UPDATE seller_profiles SET verification_status = $1, reviewed_by = $2, reviewed_at = NOW() WHERE id = $3 RETURNING *`,
      [verification_status, reviewed_by || null, req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Messages & Reports
app.post('/api/messages', async (req, res) => {
  const { listing_id, sender_id, receiver_id, message_text } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO messages (listing_id, sender_id, receiver_id, message_text) VALUES ($1, $2, $3, $4) RETURNING *`,
      [listing_id, sender_id, receiver_id, message_text]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/reports', async (req, res) => {
  const { listing_id, reporter_id, reason } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO listing_reports (listing_id, reporter_id, reason) VALUES ($1, $2, $3) RETURNING *`,
      [listing_id, reporter_id || null, reason]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Fallback to frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`AlagaMart server running on port ${PORT}`);
});