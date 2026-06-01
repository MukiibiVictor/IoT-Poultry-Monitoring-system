import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import type { User } from "../../drizzle/schema";
import { sdk } from "./sdk";
import { ENV } from "./env";
import { getUserByOpenId } from "../dbAdapter";
import { parse as parseCookies } from "cookie";
import { COOKIE_NAME } from "@shared/const";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null;
};

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: User | null = null;

  // Always try the session cookie first (works for both email/password and OAuth)
  const cookies = parseCookies(opts.req.headers.cookie ?? "");
  const sessionCookie = cookies[COOKIE_NAME];

  if (sessionCookie) {
    try {
      const session = await sdk.verifySession(sessionCookie);
      if (session) {
        user = await getUserByOpenId(session.openId) ?? null;
      }
    } catch {
      user = null;
    }
  }

  return {
    req: opts.req,
    res: opts.res,
    user,
  };
}
