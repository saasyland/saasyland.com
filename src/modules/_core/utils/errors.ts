export class AppError extends Error {
  public readonly code: string

  public constructor({ code }: { readonly code: string }) {
    super(code)
    this.name = "AppError"
    this.code = code
  }
}
