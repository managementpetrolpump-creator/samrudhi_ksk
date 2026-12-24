import { createHash } from "node:crypto";
import LoginAttempt from "@/server/models/LoginAttempt";

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

function getAttemptKey(username: string, role: string) {
  return createHash("sha256").update(`${role}:${username.trim().toLowerCase()}`).digest("hex");
}

export async function consumeLoginAttempt(username: string, role: string) {
  const key = getAttemptKey(username, role);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + WINDOW_MS);

  await LoginAttempt.updateOne(
    { key, expiresAt: { $lte: now } },
    { $set: { count: 0, expiresAt } },
  );

  let attempt;
  for (let retry = 0; retry < 3; retry++) {
    try {
      attempt = await LoginAttempt.findOneAndUpdate(
        { key },
        { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
        { upsert: true, returnDocument: "after", setDefaultsOnInsert: false },
      );
      break;
    } catch (error) {
      if (!isDuplicateKeyError(error) || retry === 2) throw error;
    }
  }

  if (!attempt) throw new Error("Could not update login attempt counter.");
  return {
    limited: attempt.count > MAX_ATTEMPTS,
    retryAfterSeconds: Math.max(1, Math.ceil((attempt.expiresAt.getTime() - now.getTime()) / 1000)),
    key,
  };
}

export async function clearLoginAttempts(key: string) {
  await LoginAttempt.deleteOne({ key });
}

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}
