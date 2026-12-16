import type { ErrorCode } from "~/src/modules/_core/constants/errors"

export class AppError extends Error {
  public readonly code: ErrorCode

  public constructor(code: ErrorCode, message: string = code) {
    super(message)
    this.name = "AppError"
    this.code = code
  }
}
