-- ============================================================================
-- AlagaMart: Davao City Domestic Pets & Farm Animals Marketplace
-- Railway-Compatible PostgreSQL Schema & Seed Data
-- Run directly in Railway PostgreSQL (Query tab or via psql $DATABASE_URL)
-- ============================================================================

BEGIN;

-- 1. Platform Users (Buyers, Sellers, Admins)
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('buyer', 'seller', 'admin')),
  phone VARCHAR(30),
  davao_district VARCHAR(80),
  account_status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Seller Verification Profiles
CREATE TABLE IF NOT EXISTS seller_profiles (
  id SERIAL PRIMARY KEY,
  user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  business_name VARCHAR(150) NOT NULL,
  davao_district VARCHAR(80) NOT NULL,
  contact_number VARCHAR(30) NOT NULL,
  verification_doc_ref TEXT NOT NULL,
  verification_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Animal Listings (Domestic Pets & Permitted Farm Animals)
CREATE TABLE IF NOT EXISTS animal_listings (
  id SERIAL PRIMARY KEY,
  seller_id INTEGER NOT NULL REFERENCES seller_profiles(id) ON DELETE CASCADE,
  title VARCHAR(180) NOT NULL,
  category VARCHAR(20) NOT NULL CHECK (category IN ('Dog', 'Cat', 'Chicken', 'Duck', 'Rabbit')),
  breed VARCHAR(100) NOT NULL,
  age_label VARCHAR(50) NOT NULL,
  sex_or_count VARCHAR(60),
  price_php NUMERIC(10, 2) NOT NULL CHECK (price_php >= 0),
  davao_location VARCHAR(80) NOT NULL,
  health_details TEXT NOT NULL,
  image_url TEXT,
  approval_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  approved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Saved / Favorited Listings
CREATE TABLE IF NOT EXISTS saved_listings (
  buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id INTEGER NOT NULL REFERENCES animal_listings(id) ON DELETE CASCADE,
  saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (buyer_id, listing_id)
);

-- 5. Buyer-Seller Messages
CREATE TABLE IF NOT EXISTS messages (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES animal_listings(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  receiver_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message_text TEXT NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Reservation & Safe Handover Requests
CREATE TABLE IF NOT EXISTS reservations (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES animal_listings(id) ON DELETE CASCADE,
  buyer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  buyer_name VARCHAR(120) NOT NULL,
  buyer_contact VARCHAR(30) NOT NULL,
  pickup_date DATE NOT NULL,
  notes TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'declined', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Reported Listings Moderation Queue
CREATE TABLE IF NOT EXISTS listing_reports (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES animal_listings(id) ON DELETE CASCADE,
  reporter_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  resolved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast Marketplace filtering
CREATE INDEX IF NOT EXISTS idx_listings_status_cat ON animal_listings(approval_status, category);
CREATE INDEX IF NOT EXISTS idx_listings_location ON animal_listings(davao_location);
CREATE INDEX IF NOT EXISTS idx_reservations_listing ON reservations(listing_id, status);
CREATE INDEX IF NOT EXISTS idx_messages_listing ON messages(listing_id, sent_at);

-- ============================================================================
-- Seed Data (Sample Davao City Users, Sellers, Listings, and Reservation)
-- ============================================================================

INSERT INTO users (id, full_name, email, password_hash, role, phone, davao_district)
VALUES
  (1, 'AlagaMart Admin', 'admin@alagamart.ph', 'hashed_admin_pw', 'admin', '0917-000-0001', 'Poblacion'),
  (2, 'Elena Reyes', 'elena@matinapaws.ph', 'hashed_seller1_pw', 'seller', '0917-412-8834', 'Matina'),
  (3, 'Roberto Cruz', 'roberto@calinanfarm.ph', 'hashed_seller2_pw', 'seller', '0928-551-2093', 'Calinan'),
  (4, 'Marco Santos', 'marco.santos@davaomail.ph', 'hashed_buyer1_pw', 'buyer', '0918-221-4091', 'Buhangin')
ON CONFLICT (id) DO NOTHING;

INSERT INTO seller_profiles (id, user_id, business_name, davao_district, contact_number, verification_doc_ref, verification_status, reviewed_by, reviewed_at)
VALUES
  (1, 2, 'Matina Paws & Tails Kennel', 'Matina', '0917-412-8834', 'Davao Brgy Matina Crossing Clearance #2026-104', 'verified', 1, NOW()),
  (2, 3, 'Calinan Heritage Backyard Farm', 'Calinan', '0928-551-2093', 'City Vet & Small Farm Registration #DAV-882', 'verified', 1, NOW())
ON CONFLICT (id) DO NOTHING;

INSERT INTO animal_listings (id, seller_id, title, category, breed, age_label, sex_or_count, price_php, davao_location, health_details, approval_status, approved_by)
VALUES
  (1, 1, 'Friendly Golden-Tan Aspin Mix Puppy', 'Dog', 'Aspin / Lab Mix', '3 months', 'Male', 2500.00, 'Matina', '2x 5-in-1 vaccine, dewormed twice, active appetite, vet record card ready.', 'approved', 1),
  (2, 1, 'Calm Ginger Tabby Domestic Cat', 'Cat', 'Domestic Shorthair (Puspin)', '8 months', 'Female', 1200.00, 'Matina', 'Anti-rabies & 4-in-1 vaccinated, litter-trained, indoor-raised.', 'approved', 1),
  (3, 2, 'Free-Range Davao Native Chickens (Trio)', 'Chicken', 'Philippine Native (Darag-type)', '5 months', '1 Rooster, 2 Hens', 1850.00, 'Calinan', 'NCD vaccinated, organic forage-fed, healthy plumage, ready for backyard laying.', 'approved', 1),
  (4, 2, 'Pair of White Pekin Farm Ducks', 'Duck', 'Pekin Duck', '4 months', '1 Drake, 1 Hen', 1400.00, 'Mintal', 'Dewormed, pond-acclimated, strong foraging appetite, zero respiratory issues.', 'approved', 1),
  (5, 1, 'Cream & White Holland Lop Rabbit', 'Rabbit', 'Holland Lop', '2.5 months', 'Female', 1900.00, 'Buhangin', 'Mite-free, weaned on timothy hay & fresh greens, gentle temperament.', 'approved', 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO reservations (id, listing_id, buyer_id, buyer_name, buyer_contact, pickup_date, notes, status)
VALUES
  (1, 3, 4, 'Marco Santos', '0918-221-4091', '2026-12-09', 'Prefer morning pickup around 9:00 AM near Calinan Poblacion.', 'confirmed')
ON CONFLICT (id) DO NOTHING;

-- Sync PostgreSQL sequences after explicit ID seed inserts
SELECT setval('users_id_seq', COALESCE((SELECT MAX(id) FROM users), 1));
SELECT setval('seller_profiles_id_seq', COALESCE((SELECT MAX(id) FROM seller_profiles), 1));
SELECT setval('animal_listings_id_seq', COALESCE((SELECT MAX(id) FROM animal_listings), 1));
SELECT setval('reservations_id_seq', COALESCE((SELECT MAX(id) FROM reservations), 1));

COMMIT;