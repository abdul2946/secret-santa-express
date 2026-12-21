import { boolean, integer, pgEnum, pgTable, serial, text, timestamp, varchar } from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["admin", "user"]);

export const teams = pgTable("teams", {
	id: serial("id").primaryKey(),
	name: varchar("name", { length: 100 }).notNull().unique(),
	createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const users = pgTable("users", {
	id: serial("id").primaryKey(),
	name: varchar("name", { length: 100 }).notNull(),
	// Stored lower-cased so lookups are case-insensitive.
	email: varchar("email", { length: 254 }).notNull().unique(),
	password: text("password").notNull(),
	role: roleEnum("role").default("user").notNull(),
	// null for admins
	teamId: integer("team_id").references(() => teams.id),
	// Inactive users neither pick nor get picked.
	active: boolean("active").default(true).notNull(),
	createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Unique giver and receiver: everyone picks once and is picked once, even under concurrent picks.
export const chits = pgTable("chits", {
	id: serial("id").primaryKey(),
	giverId: integer("giver_id").notNull().unique().references(() => users.id),
	// HMAC of the receiver's id (see services/chit-key.ts), so the pairing is unreadable in the database.
	receiverKey: varchar("receiver_key", { length: 64 }).notNull().unique(),
	createdAt: timestamp("created_at").defaultNow().notNull(),
});
