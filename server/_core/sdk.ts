/**
 * Authentication SDK
 * Handles OAuth token exchange, session JWT creation/verification,
 * and request authentication via session cookie.
 */

import { AXIOS_TIMEOUT_MS, COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { ForbiddenError } from "@shared/_core/errors";
import axios from "axios";
import { parse as parseCookieHeader } from "cookie";
import type { Request } from "express";
import { SignJWT, jwtVerify } from "jose";
import type { User } from "../../drizzle/schema";
import * as db from "../db";
import { ENV } from "./env";

const isNonEmptyString = (v: unknown): v is string =>
  typeof v === "string" && v.length > 0;

export type SessionPayload = {
  openId: string;
  appId: string;
  name: string;
};

interface TokenResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  refreshToken?: string;
}

interface UserInfo {
  openId: string;
  name: string;
  email?: string | null;
  platform?: string | null;
  loginMethod?: string | null;
}

const EXCHANGE_TOKEN_PATH = `/webdev.v1.WebDevAuthPublicService/ExchangeToken`;
const GET_USER_INFO_PATH = `/webdev.v1.WebDevAuthPublicService/GetUserInfo`;
const GET_USER_INFO_WITH_JWT_PATH = `/webdev.v1.WebDevAuthPublicService/GetUserInfoWithJwt`;

class AuthSDK {
  private readonly client = axios.create({
    baseURL: ENV.oAuthServerUrl,
    timeout: AXIOS_TIMEOUT_MS,
  });

  // ── OAuth ──────────────────────────────────────────────────────────────────

  async exchangeCodeForToken(code: string, state: string): Promise<TokenResponse> {
    const redirectUri = atob(state);
    const { data } = await this.client.post<TokenResponse>(EXCHANGE_TOKEN_PATH, {
      clientId: ENV.appId,
      grantType: "authorization_code",
      code,
      redirectUri,
    });
    return data;
  }

  async getUserInfo(accessToken: string): Promise<UserInfo> {
    const { data } = await this.client.post<UserInfo>(GET_USER_INFO_PATH, { accessToken });
    return this.normalizeUserInfo(data);
  }

  private async getUserInfoWithJwt(jwtToken: string): Promise<UserInfo> {
    const { data } = await this.client.post<UserInfo>(GET_USER_INFO_WITH_JWT_PATH, {
      jwtToken,
      projectId: ENV.appId,
    });
    return this.normalizeUserInfo(data);
  }

  private normalizeUserInfo(data: any): UserInfo {
    const loginMethod = this.deriveLoginMethod(data?.platforms, data?.platform ?? data?.loginMethod);
    return { ...data, platform: loginMethod, loginMethod };
  }

  private deriveLoginMethod(platforms: unknown, fallback: string | null | undefined): string | null {
    if (fallback) return fallback;
    if (!Array.isArray(platforms) || platforms.length === 0) return null;
    const set = new Set<string>(platforms.filter((p): p is string => typeof p === "string"));
    if (set.has("REGISTERED_PLATFORM_EMAIL")) return "email";
    if (set.has("REGISTERED_PLATFORM_GOOGLE")) return "google";
    if (set.has("REGISTERED_PLATFORM_APPLE")) return "apple";
    if (set.has("REGISTERED_PLATFORM_MICROSOFT") || set.has("REGISTERED_PLATFORM_AZURE")) return "microsoft";
    if (set.has("REGISTERED_PLATFORM_GITHUB")) return "github";
    return Array.from(set)[0]?.toLowerCase() ?? null;
  }

  // ── Session JWT ────────────────────────────────────────────────────────────

  private get secretKey() {
    return new TextEncoder().encode(ENV.cookieSecret);
  }

  async createSessionToken(openId: string, options: { expiresInMs?: number; name?: string } = {}): Promise<string> {
    const expiresInMs = options.expiresInMs ?? ONE_YEAR_MS;
    const exp = Math.floor((Date.now() + expiresInMs) / 1000);
    return new SignJWT({ openId, appId: ENV.appId, name: options.name ?? "" })
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setExpirationTime(exp)
      .sign(this.secretKey);
  }

  async verifySession(cookie: string | undefined | null): Promise<SessionPayload | null> {
    if (!cookie) return null;
    try {
      const { payload } = await jwtVerify(cookie, this.secretKey, { algorithms: ["HS256"] });
      const { openId, appId, name } = payload as Record<string, unknown>;
      // appId may be empty when OAuth is not configured — only openId is required
      if (!isNonEmptyString(openId)) return null;
      return {
        openId: openId as string,
        appId: typeof appId === "string" ? appId : "",
        name: typeof name === "string" ? name : "",
      };
    } catch {
      return null;
    }
  }

  // ── Request Auth ───────────────────────────────────────────────────────────

  async authenticateRequest(req: Request): Promise<User> {
    const cookies = parseCookieHeader(req.headers.cookie ?? "");
    const sessionCookie = cookies[COOKIE_NAME];
    const session = await this.verifySession(sessionCookie);

    if (!session) throw ForbiddenError("Invalid session");

    let user = await db.getUserByOpenId(session.openId);

    if (!user) {
      try {
        const info = await this.getUserInfoWithJwt(sessionCookie ?? "");
        await db.upsertUser({
          openId: info.openId,
          name: info.name || null,
          email: info.email ?? null,
          loginMethod: info.loginMethod ?? null,
          lastSignedIn: new Date(),
        });
        user = await db.getUserByOpenId(info.openId);
      } catch {
        throw ForbiddenError("Failed to sync user");
      }
    }

    if (!user) throw ForbiddenError("User not found");

    await db.upsertUser({ openId: user.openId, lastSignedIn: new Date() });
    return user;
  }
}

export const sdk = new AuthSDK();
