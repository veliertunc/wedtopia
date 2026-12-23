CREATE TABLE "post" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(256) NOT NULL,
	"content" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean NOT NULL,
	"image" text,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp,
	"updated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "wedding_ai_usage" (
	"model" text PRIMARY KEY NOT NULL,
	"calls" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wedding_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"data" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wedding_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"idempotency_key" uuid NOT NULL,
	"plan" jsonb NOT NULL,
	"total" integer NOT NULL,
	"status" text DEFAULT 'pending_supplier_confirmation' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wedding_total_positive" CHECK ("wedding_requests"."total" > 0)
);
--> statement-breakpoint
CREATE TABLE "wedding_rental_bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid NOT NULL,
	"renter_id" text NOT NULL,
	"idempotency_key" uuid NOT NULL,
	"day" date NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price" integer NOT NULL,
	"total" integer NOT NULL,
	"title" text NOT NULL,
	"business_name" text NOT NULL,
	"contact" text NOT NULL,
	"note" text NOT NULL,
	"delivery_address" text,
	"delivery_time" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rental_booking_quantity" CHECK ("wedding_rental_bookings"."quantity" > 0),
	CONSTRAINT "rental_booking_amount" CHECK ("wedding_rental_bookings"."total" = "wedding_rental_bookings"."unit_price" * "wedding_rental_bookings"."quantity" AND "wedding_rental_bookings"."unit_price" > 0),
	CONSTRAINT "rental_booking_status" CHECK ("wedding_rental_bookings"."status" IN ('pending','confirmed','declined','cancelled'))
);
--> statement-breakpoint
CREATE TABLE "wedding_rental_listings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"shop_id" uuid NOT NULL,
	"title" text NOT NULL,
	"business_name" text NOT NULL,
	"contact" text NOT NULL,
	"category" text NOT NULL,
	"city" text NOT NULL,
	"description" text NOT NULL,
	"price" integer NOT NULL,
	"stock" integer NOT NULL,
	"capacity" integer NOT NULL,
	"published" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "listing_price_positive" CHECK ("wedding_rental_listings"."price" > 0),
	CONSTRAINT "listing_stock_positive" CHECK ("wedding_rental_listings"."stock" > 0),
	CONSTRAINT "listing_capacity_positive" CHECK ("wedding_rental_listings"."capacity" > 0)
);
--> statement-breakpoint
CREATE TABLE "wedding_deal_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"deal_id" uuid NOT NULL,
	"revision" integer NOT NULL,
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"amount" integer,
	"message" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wedding_deals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid NOT NULL,
	"renter_id" text NOT NULL,
	"idempotency_key" uuid NOT NULL,
	"day" date NOT NULL,
	"guests" integer NOT NULL,
	"brief" text NOT NULL,
	"title" text NOT NULL,
	"business_name" text NOT NULL,
	"contact" text NOT NULL,
	"amount" integer,
	"status" text DEFAULT 'requested' NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wedding_deal_guests" CHECK ("wedding_deals"."guests" > 0),
	CONSTRAINT "wedding_deal_amount" CHECK (("wedding_deals"."amount" IS NULL OR "wedding_deals"."amount" > 0) AND ("wedding_deals"."status" NOT IN ('offered','countered','accepted') OR "wedding_deals"."amount" IS NOT NULL)),
	CONSTRAINT "wedding_deal_status" CHECK ("wedding_deals"."status" IN ('requested','offered','countered','accepted','declined','cancelled'))
);
--> statement-breakpoint
CREATE TABLE "wedding_shops" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" text NOT NULL,
	"name" text NOT NULL,
	"contact" text NOT NULL,
	"city" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wedding_plans" ADD CONSTRAINT "wedding_plans_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wedding_requests" ADD CONSTRAINT "wedding_requests_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wedding_rental_bookings" ADD CONSTRAINT "wedding_rental_bookings_listing_id_wedding_rental_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."wedding_rental_listings"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wedding_rental_bookings" ADD CONSTRAINT "wedding_rental_bookings_renter_id_user_id_fk" FOREIGN KEY ("renter_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wedding_rental_listings" ADD CONSTRAINT "wedding_rental_listings_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wedding_rental_listings" ADD CONSTRAINT "wedding_rental_listings_shop_id_wedding_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."wedding_shops"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wedding_deal_events" ADD CONSTRAINT "wedding_deal_events_deal_id_wedding_deals_id_fk" FOREIGN KEY ("deal_id") REFERENCES "public"."wedding_deals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wedding_deals" ADD CONSTRAINT "wedding_deals_listing_id_wedding_rental_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."wedding_rental_listings"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wedding_deals" ADD CONSTRAINT "wedding_deals_renter_id_user_id_fk" FOREIGN KEY ("renter_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wedding_shops" ADD CONSTRAINT "wedding_shops_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "wedding_request_idempotency" ON "wedding_requests" USING btree ("user_id","idempotency_key");--> statement-breakpoint
CREATE UNIQUE INDEX "rental_booking_idempotency" ON "wedding_rental_bookings" USING btree ("renter_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "rental_booking_day" ON "wedding_rental_bookings" USING btree ("listing_id","day","status");--> statement-breakpoint
CREATE INDEX "listing_discovery" ON "wedding_rental_listings" USING btree ("published","city");--> statement-breakpoint
CREATE INDEX "listing_shop" ON "wedding_rental_listings" USING btree ("shop_id");--> statement-breakpoint
CREATE UNIQUE INDEX "wedding_deal_event_revision" ON "wedding_deal_events" USING btree ("deal_id","revision");--> statement-breakpoint
CREATE UNIQUE INDEX "wedding_deal_idempotency" ON "wedding_deals" USING btree ("renter_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "wedding_deal_day" ON "wedding_deals" USING btree ("listing_id","day","status");--> statement-breakpoint
CREATE UNIQUE INDEX "wedding_shop_owner_name" ON "wedding_shops" USING btree ("owner_id","name");