ALTER TABLE public.study_sms ADD COLUMN kind text NOT NULL DEFAULT 'system';
ALTER TABLE public.study_sms ADD COLUMN send_after timestamptz;
CREATE INDEX study_sms_due_idx ON public.study_sms (send_after) WHERE status = 'pending' AND send_after IS NOT NULL;