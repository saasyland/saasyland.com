export type VendorDouble<Vendor, Member extends keyof Vendor> = {
  readonly [Key in Member]: Vendor[Key] extends (...parameters: infer Parameters) => infer Result
    ? (...parameters: Parameters) => Result extends Promise<Awaited<Result>> ? Promise<object | null | void> : object | string | null | void
    : Vendor[Key]
}
