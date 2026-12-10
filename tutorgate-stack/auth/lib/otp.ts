import { createHash, randomBytes, randomInt } from "node:crypto";

// OTP core: generate, hash (sha256 + per-row salt), verify, consume.
// Codes are 6 digits, valid 10 minutes, max 5 attempts. The stored code is
// NEVER stored in plaintext — only its hash, and the row is deleted within
// 24h of consumption (see cleanup-contacts.ts).

export const OTP_TTL_MIN = 10;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_DIGITS = 6;

export function generateOtp(): string {
  return String(randomInt(0, 10 ** OTP_DIGITS)).padStart(OTP_DIGITS, "0");
}

export function hashOtp(code: string): { hash: string; salt: string } {
  const salt = randomBytes(16).toString("hex");
  const hash = createHash("sha256").update(salt + code).digest("hex");
  return { hash, salt };
}

export function verifyOtp(code: string, salt: string, hash: string): boolean {
  const candidate = createHash("sha256").update(salt + code).digest("hex");
  // constant-time compare
  if (candidate.length !== hash.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i++) diff |= candidate.charCodeAt(i) ^ hash.charCodeAt(i);
  return diff === 0;
}

export function expiry(): Date {
  return new Date(Date.now() + OTP_TTL_MIN * 60 * 1000);
}