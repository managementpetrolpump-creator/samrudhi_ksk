export function getRequiredEnv(name: "MONGODB_URI" | "JWT_SECRET"): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not configured.`);
  return value;
}

export function getMongoUri(): string {
  const uri = getRequiredEnv("MONGODB_URI");
  let parsed: URL;
  try {
    parsed = new URL(uri);
  } catch {
    throw new Error("MONGODB_URI must be a valid MongoDB connection string.");
  }
  if (!["mongodb:", "mongodb+srv:"].includes(parsed.protocol) || !parsed.hostname) {
    throw new Error("MONGODB_URI must use the mongodb:// or mongodb+srv:// protocol.");
  }
  return uri;
}

export function getJwtSecret(): string {
  const secret = getRequiredEnv("JWT_SECRET");
  if (secret.length < 32) throw new Error("JWT_SECRET must be at least 32 characters.");
  return secret;
}

export function getAppTimezone(): string {
  const timezone = process.env.APP_TIMEZONE?.trim() || "Asia/Kolkata";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
  } catch {
    throw new Error("APP_TIMEZONE must be a supported IANA time zone.");
  }
  return timezone;
}

export function usesSecureAuthCookie(): boolean {
  const override = process.env.AUTH_COOKIE_SECURE;
  if (override === "true") return true;
  if (override === "false") return false;
  if (override !== undefined) throw new Error("AUTH_COOKIE_SECURE must be 'true' or 'false'.");
  return process.env.NODE_ENV === "production";
}
