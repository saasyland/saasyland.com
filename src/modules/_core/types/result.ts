export type Result<TValue, TReason extends string = "failed"> =
  | { readonly error: Error; readonly ok: false; readonly reason: TReason }
  | { readonly ok: true; readonly value: TValue }
