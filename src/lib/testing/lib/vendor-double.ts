export type VendorDouble<Vendor, Member extends keyof Vendor> = {
  readonly [Key in Member]: Vendor[Key] extends (...parameters: infer Parameters) => unknown
    ? (...parameters: Parameters) => unknown
    : Vendor[Key]
}

export type VendorCall<Vendor, Member extends keyof Vendor, Parameters extends readonly unknown[]> = Vendor[Member] extends (
  ...parameters: Parameters
) => unknown
  ? (...parameters: Parameters) => unknown
  : never
