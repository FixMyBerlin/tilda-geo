-- Static datasets: `name` becomes `title`; `pretitle` and `subtitle` are new optional lines.
-- Existing rows keep their full old name as `title` until the datasets are uploaded again.
-- Written to be safe to re-run: every step checks its own state first.

-- 1. Normalized layer configs: RENAME keeps the data.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = '"MapDatasetLayerConfig"'::regclass AND attname = 'name' AND NOT attisdropped
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_attribute
    WHERE attrelid = '"MapDatasetLayerConfig"'::regclass AND attname = 'title' AND NOT attisdropped
  ) THEN
    ALTER TABLE "MapDatasetLayerConfig" RENAME COLUMN "name" TO "title";
  END IF;
END $$;

ALTER TABLE "MapDatasetLayerConfig"
  ADD COLUMN IF NOT EXISTS "pretitle" TEXT,
  ADD COLUMN IF NOT EXISTS "subtitle" TEXT;

-- 2. MapDatasetUpload.configs (JSON array, read by the map region datasets): rename key `name` to
-- `title` in each config object. Only top-level keys are touched; `legends[].name` etc. stay.
UPDATE "MapDatasetUpload"
SET "configs" = (
  SELECT COALESCE(
    jsonb_agg(
      CASE
        WHEN jsonb_typeof(entry.value) = 'object' AND entry.value ? 'name' AND NOT entry.value ? 'title'
          THEN (entry.value - 'name') || jsonb_build_object('title', entry.value -> 'name')
        ELSE entry.value
      END
      ORDER BY entry.position
    ),
    '[]'::jsonb
  )
  FROM jsonb_array_elements("configs") WITH ORDINALITY AS entry(value, position)
)
WHERE jsonb_typeof("configs") = 'array'
  AND EXISTS (
    SELECT 1
    FROM jsonb_array_elements("configs") AS old_entry(value)
    WHERE jsonb_typeof(old_entry.value) = 'object' AND old_entry.value ? 'name' AND NOT old_entry.value ? 'title'
  );

-- 3. MapDatasetUpload.styleGroups (JSON array or NULL): same key rename.
UPDATE "MapDatasetUpload"
SET "styleGroups" = (
  SELECT COALESCE(
    jsonb_agg(
      CASE
        WHEN jsonb_typeof(entry.value) = 'object' AND entry.value ? 'name' AND NOT entry.value ? 'title'
          THEN (entry.value - 'name') || jsonb_build_object('title', entry.value -> 'name')
        ELSE entry.value
      END
      ORDER BY entry.position
    ),
    '[]'::jsonb
  )
  FROM jsonb_array_elements("styleGroups") WITH ORDINALITY AS entry(value, position)
)
WHERE jsonb_typeof("styleGroups") = 'array'
  AND EXISTS (
    SELECT 1
    FROM jsonb_array_elements("styleGroups") AS old_entry(value)
    WHERE jsonb_typeof(old_entry.value) = 'object' AND old_entry.value ? 'name' AND NOT old_entry.value ? 'title'
  );
