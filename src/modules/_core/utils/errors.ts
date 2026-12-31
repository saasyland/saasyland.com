import type { ErrorCodes } from "~/src/modules/_core/types/error-codes"

export class AppError extends Error {
  public readonly code: ErrorCodes["code"]

  public constructor({ code }: ErrorCodes["entry"]) {
    super(code)
    this.name = "AppError"
    this.code = code
  }
}
