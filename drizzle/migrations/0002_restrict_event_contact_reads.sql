-- Keep submitter contact details on community_events away from ordinary
-- signed-in accounts.
--
-- anon has column grants that exclude contact_phone and contact_email.
-- authenticated has a table-level SELECT (reviewers need the contact fields),
-- so the "approved events" row policy also handing rows to authenticated let
-- any signed-in account read those two columns. Reviewers keep full access
-- through "Staff can read community events". Signed-in accounts with no
-- reviewer role no longer see event rows; signed-out visitors are unaffected.
ALTER POLICY "Approved community events are publicly readable"
  ON public.community_events TO anon;
