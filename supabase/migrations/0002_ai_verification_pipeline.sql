-- ============================================================================
-- NotesMarket Migration 0002: AI Verification Pipeline, OCR & Error Tracking
-- Non-destructive: preserves all existing users, notes, and uploaded files.
-- ============================================================================

-- 1. Expand notes.verification_status to support PROCESSING and FAILED states
alter table public.notes
  drop constraint if exists notes_verification_status_check;

alter table public.notes
  add constraint notes_verification_status_check
  check (verification_status in ('PENDING', 'PROCESSING', 'APPROVED', 'NEEDS_REVIEW', 'REJECTED', 'FAILED'));

-- 2. Expand notes_ai_verification.verification_status to allow FAILED
alter table public.notes_ai_verification
  drop constraint if exists notes_ai_verification_verification_status_check;

alter table public.notes_ai_verification
  add constraint notes_ai_verification_verification_status_check
  check (verification_status in ('APPROVED', 'NEEDS_REVIEW', 'REJECTED', 'FAILED'));

-- 3. Add PDF type detection, OCR status, page counts, error & timestamp fields
alter table public.notes_ai_verification
  add column if not exists pdf_type text not null default 'TEXT'
    check (pdf_type in ('TEXT', 'SCANNED', 'MIXED', 'CORRUPTED')),
  add column if not exists ocr_status text not null default 'NOT_REQUIRED'
    check (ocr_status in ('NOT_REQUIRED', 'PENDING', 'PROCESSING', 'COMPLETED', 'FAILED')),
  add column if not exists pages_total int not null default 0,
  add column if not exists pages_processed int not null default 0,
  add column if not exists processing_stage text not null default 'QUEUED',
  add column if not exists processing_error text,
  add column if not exists verified_at timestamptz;
