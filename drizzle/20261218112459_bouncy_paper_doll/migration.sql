CREATE TYPE "role" AS ENUM('admin', 'user');--> statement-breakpoint
CREATE TABLE "chits" (
	"id" serial PRIMARY KEY,
	"giver_id" integer NOT NULL UNIQUE,
	"receiver_id" integer NOT NULL UNIQUE,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "teams" (
	"id" serial PRIMARY KEY,
	"name" varchar(100) NOT NULL UNIQUE,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY,
	"name" varchar(100) NOT NULL,
	"phone" varchar(20) NOT NULL UNIQUE,
	"password" text NOT NULL,
	"role" "role" DEFAULT 'user'::"role" NOT NULL,
	"team_id" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "chits" ADD CONSTRAINT "chits_giver_id_users_id_fkey" FOREIGN KEY ("giver_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "chits" ADD CONSTRAINT "chits_receiver_id_users_id_fkey" FOREIGN KEY ("receiver_id") REFERENCES "users"("id");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_team_id_teams_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id");