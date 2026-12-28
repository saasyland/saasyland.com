export type VendorCall<Vendor, Member extends keyof Vendor, Parameters extends readonly unknown[]> = Vendor[Member] extends (
  ...parameters: Parameters
) => unknown
  ? (...parameters: Parameters) => unknown
  : never
