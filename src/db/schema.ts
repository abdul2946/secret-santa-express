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
	phone: varchar("phone", { length: 20 }).notNull().unique(),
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
	receiverId: integer("receiver_id").notNull().unique().references(() => users.id),
	createdAt: timestamp("created_at").defaultNow().notNull(),
});
