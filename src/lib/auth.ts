import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import type { AuthUser } from "@/lib/users";

const COOKIE = "app_session";
function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) throw new Error("AUTH_SECRET ต้องมีอย่างน้อย 32 ตัวอักษร");
  return new TextEncoder().encode(value);
}
export async function createSession(user:AuthUser) {
  const token = await new SignJWT(user).setProtectedHeader({alg:"HS256"}).setIssuedAt().setExpirationTime("8h").sign(secret());
  (await cookies()).set(COOKIE, token, { httpOnly:true, secure:process.env.NODE_ENV==="production", sameSite:"lax", path:"/", maxAge:60*60*8 });
}
export async function clearSession() { (await cookies()).delete(COOKIE); }
export const getSession = cache(async (): Promise<AuthUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try { return (await jwtVerify(token, secret())).payload as unknown as AuthUser; } catch { return null; }
});
export async function requireUser() { const user=await getSession(); if(!user) redirect("/?error=กรุณาเข้าสู่ระบบ"); return user; }
