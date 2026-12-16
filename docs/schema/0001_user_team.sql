CREATE TABLE public.user_team (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_team_phone_key UNIQUE (phone)
);
GRANT ALL ON public.user_team TO service_role;
ALTER TABLE public.user_team ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotes ADD COLUMN created_by_team_id uuid REFERENCES public.user_team(id) ON DELETE SET NULL;
CREATE INDEX quotes_created_by_team_idx ON public.quotes(created_by_team_id);