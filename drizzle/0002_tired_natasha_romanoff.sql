ALTER TABLE "drinks" ADD COLUMN "alcohol_level" text;--> statement-breakpoint
ALTER TABLE "drinks" ADD COLUMN "flavor_profiles" jsonb;--> statement-breakpoint
UPDATE "drinks" SET "alcohol_level" = "recipe"->>'alcoholLevel' WHERE "alcohol_level" IS NULL;--> statement-breakpoint
UPDATE "drinks" SET "flavor_profiles" = "recipe"->'flavorProfiles' WHERE "flavor_profiles" IS NULL;--> statement-breakpoint
ALTER TABLE "drinks" ALTER COLUMN "alcohol_level" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "drinks" ALTER COLUMN "flavor_profiles" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "drinks_alcohol_level_idx" ON "drinks" USING btree ("alcohol_level");--> statement-breakpoint
CREATE INDEX "drinks_flavor_profiles_idx" ON "drinks" USING gin ("flavor_profiles");
