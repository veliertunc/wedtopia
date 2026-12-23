CREATE TABLE "wedding_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"type" text NOT NULL,
	"data" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "wedding_photos" ADD CONSTRAINT "wedding_photos_listing_id_wedding_rental_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."wedding_rental_listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "wedding_photo_listing" ON "wedding_photos" USING btree ("listing_id","position");