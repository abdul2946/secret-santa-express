import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres/neon-http";

export const db = drizzle(process.env.DATABASE_URL!);

// Postgres unique_violation; drivers put the code on the error or its cause.
export const isUniqueViolation = (err: any) => (err?.code ?? err?.cause?.code) === "23505";
export const isForeignKeyViolation = (err: any) => (err?.code ?? err?.cause?.code) === "23503";
