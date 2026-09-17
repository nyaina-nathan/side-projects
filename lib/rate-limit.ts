import type { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";

export type RateLimitKey = string;

export type RateLimitConfig = {
  windowMs: number;
  maxRequests: number;
};

type Bucket = {
  tokens: number;
  lastRefill: number;
};

const buckets = new Map<RateLimitKey, Bucket>();

function refillTokens(bucket: Bucket, config: RateLimitConfig, now: number) {
  const elapsedMs = now - bucket.lastRefill;
  const tokensToAdd = (elapsedMs / config.windowMs) * config.maxRequests;

  bucket.tokens = Math.min(config.maxRequests, bucket.tokens + tokensToAdd);
  bucket.lastRefill = now;
}

export function checkRateLimit(key: RateLimitKey, config: RateLimitConfig) {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket) {
    buckets.set(key, { tokens: config.maxRequests - 1, lastRefill: now });
    return;
  }

  if (now - bucket.lastRefill > config.windowMs * 2) {
    buckets.delete(key);
    buckets.set(key, { tokens: config.maxRequests - 1, lastRefill: now });
    return;
  }

  refillTokens(bucket, config, now);

  if (bucket.tokens < 1) {
    throw new AppError(
      "Too Many Requests",
      429,
      "Rate limit exceeded. Please try again later.",
      "rate-limit",
    );
  }

  bucket.tokens -= 1;
}

export function getClientIdentifier(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const ip = forwarded?.split(",")[0]?.trim() ?? realIp ?? "anonymous";
  return ip;
}
