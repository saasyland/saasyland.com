export const textValueOf = (children: unknown): string =>
  typeof children === "string" || typeof children === "number" ? String(children) : ""
