import { createHash, timingSafeEqual } from "crypto";
import type { NextFunction, Request, Response } from "express";

function adminKeyMatches(provided: string, expected: string): boolean {
  const providedHash = createHash("sha256").update(provided).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(providedHash, expectedHash);
}

function providedAdminKeys(req: Request): string[] {
  const keys: string[] = [];
  const headerKey = req.get("x-admin-key");
  if (typeof headerKey === "string" && headerKey.trim() !== "") {
    keys.push(headerKey.trim());
  }
  const authorization = req.get("authorization");
  if (typeof authorization === "string") {
    const match = /^Bearer\s+(\S+)$/i.exec(authorization.trim());
    if (match?.[1]) keys.push(match[1]);
  }
  return keys;
}

/**
 * Admin order routes stay closed unless ADMIN_API_KEY is set and the request presents it.
 * A missing key is 503, never an open list.
 */
export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const configured = process.env.ADMIN_API_KEY?.trim();
  if (!configured) {
    console.warn(
      "ADMIN_API_KEY is not set; refusing order admin request. Order reads and admin changes stay closed until ADMIN_API_KEY is set.",
    );
    res.status(503).json({ error: "Order admin API is not configured" });
    return;
  }

  const provided = providedAdminKeys(req);
  if (!provided.some((key) => adminKeyMatches(key, configured))) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  next();
}
