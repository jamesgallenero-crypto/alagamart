BEGIN;

--Platform Users (Buyers, Sellers, Admins)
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

--Seller Verification Profiles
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

--Animal Listings (Domestic Pets & Permitted Farm Animals)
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

--Saved / Favorited Listings
CREATE TABLE IF NOT EXISTS saved_listings (
  buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id INTEGER NOT NULL REFERENCES animal_listings(id) ON DELETE CASCADE,
  saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (buyer_id, listing_id)
);

--Buyer-Seller Messages
CREATE TABLE IF NOT EXISTS messages (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES animal_listings(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  receiver_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message_text TEXT NOT NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

--Reservation & Safe Handover Requests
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

--Reported Listings Moderation Queue
CREATE TABLE IF NOT EXISTS listing_reports (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES animal_listings(id) ON DELETE CASCADE,
  reporter_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  resolved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

--Indexes for fast Marketplace filtering
CREATE INDEX IF NOT EXISTS idx_listings_status_cat ON animal_listings(approval_status, category);
CREATE INDEX IF NOT EXISTS idx_listings_location ON animal_listings(davao_location);
CREATE INDEX IF NOT EXISTS idx_reservations_listing ON reservations(listing_id, status);
CREATE INDEX IF NOT EXISTS idx_messages_listing ON messages(listing_id, sent_at);

-- Persistent login sessions; only token hashes are stored.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at);
ALTER TABLE animal_listings ADD COLUMN IF NOT EXISTS archived BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS idx_reservation_buyer ON reservations(buyer_id);
CREATE INDEX IF NOT EXISTS idx_message_receiver ON messages(receiver_id);
COMMIT;
