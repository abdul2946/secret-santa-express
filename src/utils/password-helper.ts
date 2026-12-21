import bcrypt from "bcryptjs";
import { randomInt } from "node:crypto";

// Look-alikes (I l 1 O 0) left out so the emailed password is easy to read; specials are HTML- and URL-safe.
const SETS = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnopqrstuvwxyz", "23456789", "!@#$%*?"];
const ALL = SETS.join("");

/** 8 characters with at least one capital, lowercase, number and special character. */
export const generatePassword = () => {
	const chars = [...SETS.map((s) => s[randomInt(s.length)]!), ...Array.from({ length: 4 }, () => ALL[randomInt(ALL.length)]!)];
	for (let i = chars.length - 1; i > 0; i--) {
		const j = randomInt(i + 1);
		[chars[i], chars[j]] = [chars[j]!, chars[i]!];
	}
	return chars.join("");
};

export const hashPassword = async (password: string) => {
  const salt = await bcrypt.genSalt(10);
  return await bcrypt.hash(password, salt);
};

export const comparePassword = async (
  password: string,
  hashedPassword: string,
) => await bcrypt.compare(password, hashedPassword);
