-- Merge only the 29 stations created by the 17:22 live verification into their imported originals.
SET LOCAL standard_conforming_strings = on;
LOCK TABLE public.monitored_systems, public.system_readings, public.system_daily, public.system_alerts, public.station_noc_metadata, public.station_portal_links, public.station_reports, public.station_sms IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE actes_station_map (live_id uuid PRIMARY KEY, original_id uuid NOT NULL) ON COMMIT DROP;
INSERT INTO actes_station_map
SELECT live.id, original.id
FROM public.monitored_systems live
JOIN public.monitored_systems original ON original.brand = live.brand AND original.station_id = live.station_id
WHERE live.created_at >= '2026-12-16T17:00:00Z'
  AND original.created_at < '2026-12-16T17:00:00Z';

DO $actes_map_verify$ BEGIN
  IF (SELECT count(*) FROM actes_station_map) <> 29 THEN
    RAISE EXCEPTION 'Expected exactly 29 verification station pairs';
  END IF;
END $actes_map_verify$;

-- Natural-key conflicts keep the imported historical row; current schema has none, but this makes retry safe.
DELETE FROM public.system_readings live
USING actes_station_map m
WHERE live.system_id = m.live_id
  AND EXISTS (SELECT 1 FROM public.system_readings original WHERE original.system_id = m.original_id AND original.ts = live.ts);
UPDATE public.system_readings live SET system_id = m.original_id FROM actes_station_map m WHERE live.system_id = m.live_id;

DELETE FROM public.system_daily live
USING actes_station_map m
WHERE live.system_id = m.live_id
  AND EXISTS (SELECT 1 FROM public.system_daily original WHERE original.system_id = m.original_id AND original.day = live.day);
UPDATE public.system_daily live SET system_id = m.original_id FROM actes_station_map m WHERE live.system_id = m.live_id;

DELETE FROM public.system_alerts live
USING actes_station_map m
WHERE live.system_id = m.live_id AND live.resolved_at IS NULL
  AND EXISTS (SELECT 1 FROM public.system_alerts original WHERE original.system_id = m.original_id AND original.kind = live.kind AND original.resolved_at IS NULL);
UPDATE public.system_alerts live SET system_id = m.original_id FROM actes_station_map m WHERE live.system_id = m.live_id;

DELETE FROM public.station_noc_metadata live USING actes_station_map m WHERE live.system_id = m.live_id AND EXISTS (SELECT 1 FROM public.station_noc_metadata original WHERE original.system_id = m.original_id);
UPDATE public.station_noc_metadata live SET system_id = m.original_id FROM actes_station_map m WHERE live.system_id = m.live_id;

DELETE FROM public.station_reports live
USING actes_station_map m
WHERE live.system_id = m.live_id
  AND EXISTS (SELECT 1 FROM public.station_reports original WHERE original.system_id = m.original_id AND original.week_end = live.week_end);
UPDATE public.station_reports live SET system_id = m.original_id FROM actes_station_map m WHERE live.system_id = m.live_id;

UPDATE public.station_portal_links live SET system_id = m.original_id FROM actes_station_map m WHERE live.system_id = m.live_id;
UPDATE public.station_sms live SET system_id = m.original_id FROM actes_station_map m WHERE live.system_id = m.live_id;

DELETE FROM public.monitored_systems live USING actes_station_map m WHERE live.id = m.live_id;

DO $actes_merge_verify$ BEGIN
  IF EXISTS (SELECT 1 FROM public.monitored_systems WHERE created_at >= '2026-12-16T17:00:00Z') THEN
    RAISE EXCEPTION 'Verification station rows remain';
  END IF;
  IF (SELECT count(*) FROM public.monitored_systems) <> 46 THEN
    RAISE EXCEPTION 'Expected 46 imported stations after merge';
  END IF;
  IF EXISTS (SELECT 1 FROM (SELECT brand, station_id FROM public.monitored_systems GROUP BY brand, station_id HAVING count(*) > 1) duplicates) THEN
    RAISE EXCEPTION 'Duplicate station identities remain';
  END IF;
  IF EXISTS (SELECT 1 FROM actes_station_map m LEFT JOIN public.monitored_systems original ON original.id = m.original_id WHERE original.id IS NULL) THEN
    RAISE EXCEPTION 'An imported original station is missing';
  END IF;
END $actes_merge_verify$;
