-- VIPRA Connect — PostgreSQL 1-Lakh+ Trigram Search Indexes
-- Run ONCE after `npx prisma migrate deploy` on staging/production PostgreSQL:
--   psql "$DATABASE_URL" -f api/prisma/sql/001_trgm_indexes.sql
--
-- Keeps admin substring searches (ILIKE '%query%') under ~10ms at 100,000+ rows.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_members_full_name_trgm
  ON members USING gin ("fullName" gin_trgm_ops);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_members_member_id_trgm
  ON members USING gin ("memberId" gin_trgm_ops);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_accounts_phone_trgm
  ON accounts USING gin ("phoneNumber" gin_trgm_ops);
