CREATE TABLE public.monitored_systems (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_phone text NOT NULL DEFAULT '',
  customer_name text NOT NULL DEFAULT '',
  brand text NOT NULL DEFAULT '',
  station_id text NOT NULL DEFAULT '',
  serial text NOT NULL DEFAULT '',
  expected_daily_kwh numeric,
  tariff_per_kwh numeric NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  sms_alerts boolean NOT NULL DEFAULT false,
  weekly_report boolean NOT NULL DEFAULT false
);
GRANT ALL ON public.monitored_systems TO service_role;
ALTER TABLE public.monitored_systems ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.noc_presentations (
  id text NOT NULL,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id)
);
GRANT ALL ON public.noc_presentations TO service_role;
ALTER TABLE public.noc_presentations ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.station_noc_metadata (
  system_id uuid NOT NULL,
  city text,
  vital boolean NOT NULL DEFAULT false,
  hidden boolean NOT NULL DEFAULT false,
  PRIMARY KEY (system_id)
);
GRANT ALL ON public.station_noc_metadata TO service_role;
ALTER TABLE public.station_noc_metadata ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.station_portal_links (
  id text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id)
);
GRANT ALL ON public.station_portal_links TO service_role;
ALTER TABLE public.station_portal_links ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.station_reports (
  id text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id)
);
GRANT ALL ON public.station_reports TO service_role;
ALTER TABLE public.station_reports ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.catalogs ADD COLUMN IF NOT EXISTS file_sha256 text;
ALTER TABLE public.catalogs ADD COLUMN IF NOT EXISTS source_id text;
ALTER TABLE public.catalogs ADD COLUMN IF NOT EXISTS source_rev text;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS app_chat boolean NOT NULL DEFAULT false;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS support_mode boolean NOT NULL DEFAULT false;