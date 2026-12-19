const NO_STAMP = ""

export const readBodyStamp = (attribute: string): string =>
  typeof document === "undefined" ? NO_STAMP : (document.body.getAttribute(attribute) ?? NO_STAMP)
