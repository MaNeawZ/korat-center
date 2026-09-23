import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { getUser, type AuthUser } from "@/lib/users";

const COOKIE = "app_session";
function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) throw new Error("AUTH_SECRET ต้องมีอย่างน้อย 32 ตัวอักษร");
  return new TextEncoder().encode(value);
}
export async function createSession(user:AuthUser) {
  const token = await new SignJWT({ id: user.id, session_version: user.session_version }).setProtectedHeader({alg:"HS256"}).setIssuedAt().setExpirationTime("8h").sign(secret());
  (await cookies()).set(COOKIE, token, { httpOnly:true, secure:process.env.NODE_ENV==="production", sameSite:"lax", path:"/", maxAge:60*60*8 });
}
export async function clearSession() { (await cookies()).delete(COOKIE); }
export const getSession = cache(async (): Promise<AuthUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  let id: number;
  let sessionVersion: number;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (typeof payload.id !== "number" || !Number.isSafeInteger(payload.id)) return null;
    id = payload.id;
    sessionVersion = typeof payload.session_version === "number" ? payload.session_version : 0;
  } catch { return null; }
  const user = await getUser(id);
  if (!user || user.session_version !== sessionVersion) return null;
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    role: user.role,
    image_b64: user.image_b64,
    session_version: user.session_version,
  };
});
export async function requireUser() { const user=await getSession(); if(!user) redirect(`/?error=${encodeURIComponent("กรุณาเข้าสู่ระบบ")}`); return user; }
