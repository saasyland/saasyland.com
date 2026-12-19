export const textValueProps = (children: unknown): { readonly textValue?: string } =>
  typeof children === "string" || typeof children === "number" ? { textValue: String(children) } : {}
