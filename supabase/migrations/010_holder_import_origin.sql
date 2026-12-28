ALTER TABLE public.laptop_holders
  ADD COLUMN IF NOT EXISTS inserted_via TEXT NOT NULL DEFAULT 'manual';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'laptop_holders_inserted_via_check'
      AND conrelid = 'public.laptop_holders'::regclass
  ) THEN
    ALTER TABLE public.laptop_holders
      ADD CONSTRAINT laptop_holders_inserted_via_check
      CHECK (inserted_via IN ('manual', 'excel_import'));
  END IF;
END
$$;
