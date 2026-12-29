-- What the map showed when an internal note was written; older notes stay null.
ALTER TABLE "Note" ADD COLUMN "mapView" JSONB;
