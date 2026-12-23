import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { familyLabel } from "@/data/family";
import { findUser, type User } from "@/lib/db";

const PIN = process.env.APP_PIN || "1234";
// The database URL is already secret, so it signs the login cookie without extra setup.
const SECRET =
  process.env.AUTH_SECRET || process.env.DATABASE_URL || process.env.POSTGRES_URL || "local-development-only";
const TOKEN = createHmac("sha256", SECRET).update(`diet-tracker:${PIN}`).digest("hex");

const AUTH_COOKIE = "dt_auth";
const USER_COOKIE = "dt_user";
const OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  secure: Boolean(process.env.VERCEL),
  path: "/",
  // Browsers keep cookies for 400 days at most. Saving a meal starts the count again.
  maxAge: 60 * 60 * 24 * 400,
} as const;

function same(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function logIn(pin: string): Promise<boolean> {
  if (!same(pin, PIN)) return false;
  (await cookies()).set(AUTH_COOKIE, TOKEN, OPTIONS);
  return true;
}

export async function isLoggedIn(): Promise<boolean> {
  return same((await cookies()).get(AUTH_COOKIE)?.value ?? "", TOKEN);
}

export async function setUser(id: number) {
  (await cookies()).set(USER_COOKIE, String(id), OPTIONS);
}

export async function renewSession(id: number) {
  (await cookies()).set(AUTH_COOKIE, TOKEN, OPTIONS);
  await setUser(id);
}

export async function logOut() {
  const jar = await cookies();
  jar.delete(AUTH_COOKIE);
  jar.delete(USER_COOKIE);
}

export async function currentUser(): Promise<User | undefined> {
  if (!(await isLoggedIn())) return undefined;
  const id = (await cookies()).get(USER_COOKIE)?.value ?? "";
  const user = /^\d{1,9}$/.test(id) ? await findUser(Number(id)) : undefined;
  return user && familyLabel(user.name) ? user : undefined;
}
