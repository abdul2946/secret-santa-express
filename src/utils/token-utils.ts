import jwt, { type SignOptions } from "jsonwebtoken";
import "dotenv/config";

type User = {
  id: string | number;
  email?: string;
};

export function genAccessToken(user: User): string {
  const payload = {
    id: user.id,
    email: user.email,
  };

  const secret = process.env.ACCESS_TOKEN_SECRET as string;
  const expiresIn = process.env.ACCESS_TOKEN_EXPIRY as any;

  const options: SignOptions = {
    expiresIn,
  };

  return jwt.sign(payload, secret, options);
}

export function genRefreshToken(user: User): string {
  const payload = {
    id: user.id,
  };

  const secret = process.env.REFRESH_TOKEN_SECRET as string;
  const expiresIn = process.env.REFRESH_TOKEN_EXPIRY as any;

  const options: SignOptions = {
    expiresIn,
  };
  return jwt.sign(payload, secret, options);
}
