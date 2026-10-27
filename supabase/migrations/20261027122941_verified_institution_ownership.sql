-- Operator-provisioned ownership claims are consumed only by verified email identities.
CREATE TABLE public.institution_owner_claims (
  institution_id uuid PRIMARY KEY REFERENCES public.institutions ON DELETE CASCADE,
  email text NOT NULL CHECK (email = lower(trim(email))),
  claimed_by uuid REFERENCES auth.users ON DELETE SET NULL,
  claimed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.institution_owner_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY owner_claim_service_only ON public.institution_owner_claims FOR ALL TO service_role
  USING (true) WITH CHECK (true);
REVOKE ALL ON public.institution_owner_claims FROM anon, authenticated;
GRANT ALL ON public.institution_owner_claims TO service_role;

CREATE FUNCTION public.claim_verified_institution_ownership() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE target uuid;
BEGIN
  IF NEW.email_confirmed_at IS NULL THEN RETURN NEW; END IF;
  FOR target IN
    UPDATE institution_owner_claims SET claimed_by = NEW.id, claimed_at = now()
    WHERE email = lower(NEW.email) AND claimed_at IS NULL RETURNING institution_id
  LOOP
    INSERT INTO institution_memberships(institution_id, user_id, role) VALUES (target, NEW.id, 'admin')
      ON CONFLICT (institution_id, user_id) DO UPDATE SET role = 'admin';
  END LOOP;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_verified_institution_ownership() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_verified_institution_ownership() TO service_role;
CREATE TRIGGER on_verified_institution_owner
  AFTER INSERT OR UPDATE OF email_confirmed_at, email ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.claim_verified_institution_ownership();
