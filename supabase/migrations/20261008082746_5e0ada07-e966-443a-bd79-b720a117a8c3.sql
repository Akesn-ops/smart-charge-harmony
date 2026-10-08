CREATE POLICY "hosts upload own charger photos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'charger-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "hosts read own charger photos" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'charger-photos' AND (storage.foldername(name))[1] = auth.uid()::text);