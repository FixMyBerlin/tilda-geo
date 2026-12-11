-- Static datasets with `featureIdKeys` in meta.ts: MapLibre reads their readable feature id from this property.
ALTER TABLE "MapDatasetUpload" ADD COLUMN IF NOT EXISTS "promoteId" TEXT;
