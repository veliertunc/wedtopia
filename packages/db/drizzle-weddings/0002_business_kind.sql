ALTER TABLE "wedding_shops" ADD COLUMN "kind" text DEFAULT 'shop' NOT NULL;--> statement-breakpoint
ALTER TABLE "wedding_shops" ADD CONSTRAINT "wedding_shop_kind" CHECK ("wedding_shops"."kind" IN ('place','performer','shop'));--> statement-breakpoint
-- Businesses that only list places so far were registered before kinds existed.
UPDATE "wedding_shops" SET "kind" = 'place' WHERE EXISTS (SELECT 1 FROM "wedding_rental_listings" l WHERE l."shop_id" = "wedding_shops"."id") AND NOT EXISTS (SELECT 1 FROM "wedding_rental_listings" l WHERE l."shop_id" = "wedding_shops"."id" AND l."category" <> 'Venues');
