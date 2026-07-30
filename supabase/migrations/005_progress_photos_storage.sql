-- Migration 005: Supabase Storage bucket for Pro progress photos
-- Replaces AWS S3 for skin photo uploads.
-- Free tier: 1 GB storage included with Supabase project.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'progress-photos',
  'progress-photos',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

-- Public bucket for images + videos (community, thumbnails, influencer uploads)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'glowai-uploads',
  'glowai-uploads',
  true,
  524288000,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime', 'video/webm']
)
ON CONFLICT (id) DO UPDATE
SET file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ── progress-photos (private) ────────────────────────────────────────────────

DROP POLICY IF EXISTS "Users can upload own progress photos" ON storage.objects;
CREATE POLICY "Users can upload own progress photos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'progress-photos'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can read own progress photos" ON storage.objects;
CREATE POLICY "Users can read own progress photos"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'progress-photos'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Users can delete own progress photos" ON storage.objects;
CREATE POLICY "Users can delete own progress photos"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'progress-photos'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- ── glowai-uploads (public read) ───────────────────────────────────────────

DROP POLICY IF EXISTS "Anyone can read glowai uploads" ON storage.objects;
CREATE POLICY "Anyone can read glowai uploads"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'glowai-uploads');

DROP POLICY IF EXISTS "Service role can upload glowai uploads" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated can upload glowai uploads" ON storage.objects;
CREATE POLICY "Authenticated can upload glowai uploads"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'glowai-uploads');
