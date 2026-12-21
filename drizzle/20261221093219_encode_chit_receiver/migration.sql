-- Old chits store the receiver in plain text and cannot be encoded without the secret; wiped on purpose.
DELETE FROM "chits";--> statement-breakpoint
ALTER TABLE "chits" DROP CONSTRAINT "chits_receiver_id_users_id_fkey";--> statement-breakpoint
ALTER TABLE "chits" DROP CONSTRAINT "chits_receiver_id_key";--> statement-breakpoint
ALTER TABLE "chits" ADD COLUMN "receiver_key" varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE "chits" DROP COLUMN "receiver_id";--> statement-breakpoint
ALTER TABLE "chits" ADD CONSTRAINT "chits_receiver_key_key" UNIQUE("receiver_key");