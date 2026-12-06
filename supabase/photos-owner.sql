-- Scott Hub: photos are private to their owner (audit S1, 06/12/2026).
-- Run once in the Supabase SQL editor, AFTER the updated photos-import function
-- is deployed and the app has been opened once (that moves existing photos into
-- your folder). Safe to run again.
--
-- Before: any signed-in user with MFA could read every photo in the bucket.
-- After: only files in the folder named after your user id.

drop policy if exists photos_read_mfa on storage.objects;
create policy photos_read_mfa on storage.objects for select to authenticated
  using (
    bucket_id = 'photos'
    and public.is_mfa()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Check: should list only files under your user id.
-- select name from storage.objects where bucket_id = 'photos' order by name;
