export type VendorDouble<Vendor, Member extends keyof Vendor> = {
  readonly [Key in Member]: Vendor[Key] extends (...parameters: infer Parameters) => unknown
    ? (...parameters: Parameters) => unknown
    : Vendor[Key]
}
