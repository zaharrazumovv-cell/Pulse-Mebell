BEGIN;
CREATE SCHEMA IF NOT EXISTS pulse_mebel_private;
REVOKE ALL ON SCHEMA pulse_mebel_private FROM PUBLIC, anon, authenticated;
CREATE TABLE IF NOT EXISTS pulse_mebel_private.admins (
    user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
);
REVOKE ALL ON TABLE pulse_mebel_private.admins FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.pulse_mebel_is_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM pulse_mebel_private.admins
        WHERE user_id = (SELECT auth.uid())
    );
$$;
REVOKE ALL ON FUNCTION public.pulse_mebel_is_admin() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pulse_mebel_is_admin() TO authenticated;

CREATE TABLE IF NOT EXISTS public.pulse_mebel_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    room text NOT NULL CHECK (char_length(btrim(room)) BETWEEN 1 AND 100),
    item text NOT NULL CHECK (char_length(btrim(item)) BETWEEN 1 AND 150),
    phone text NOT NULL CHECK (
        phone ~ '^[+0-9(). -]{5,35}$'
        AND char_length(regexp_replace(phone, '[^0-9]', '', 'g')) >= 5
    ),
    email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 120 AND position('@' IN email) > 1),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pulse_mebel_requests_created_at_idx ON public.pulse_mebel_requests (created_at DESC);
ALTER TABLE public.pulse_mebel_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.pulse_mebel_requests FROM PUBLIC, anon, authenticated;
GRANT INSERT (room, item, phone, email) ON TABLE public.pulse_mebel_requests TO anon;
GRANT SELECT ON TABLE public.pulse_mebel_requests TO authenticated;

DROP POLICY IF EXISTS pulse_mebel_public_submit ON public.pulse_mebel_requests;
CREATE POLICY pulse_mebel_public_submit ON public.pulse_mebel_requests
FOR INSERT TO anon WITH CHECK (true);

DROP POLICY IF EXISTS pulse_mebel_admin_read ON public.pulse_mebel_requests;
CREATE POLICY pulse_mebel_admin_read ON public.pulse_mebel_requests
FOR SELECT TO authenticated USING ((SELECT public.pulse_mebel_is_admin()));
COMMIT;

-- Create a user in Supabase Auth first. Insert that user's UUID using SQL Editor.
-- INSERT INTO pulse_mebel_private.admins (user_id) VALUES ('USER_UUID');
