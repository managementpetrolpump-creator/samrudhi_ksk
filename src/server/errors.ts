export class AppError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "AppError";
  }
}

export function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}
