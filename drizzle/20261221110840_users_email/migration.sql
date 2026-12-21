ALTER TABLE "users" RENAME COLUMN "phone" TO "email";--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "email" SET DATA TYPE varchar(254) USING "email"::varchar(254);--> statement-breakpoint
-- Existing users only had phone numbers: give each a unique placeholder until an admin sets the real email.
UPDATE "users" SET "email" = 'user-' || "id" || '@example.invalid';