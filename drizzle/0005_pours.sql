CREATE TABLE "pours" (
	"id" text PRIMARY KEY NOT NULL,
	"edit_token_hash" text NOT NULL,
	"order" jsonb NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"error_code" text,
	"claimed_at" timestamp with time zone,
	"heartbeat_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "pours_created_at_idx" ON "pours" USING btree ("created_at");