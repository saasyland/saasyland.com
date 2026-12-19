const NO_STAMP = ""

export const readBodyStamp = (attribute: string): string =>
  typeof document === "undefined" ? NO_STAMP : (document.body.getAttribute(attribute) ?? NO_STAMP)

export const subscribeToBodyStamp = ({
  attribute,
  onChange,
}: {
  readonly attribute: string
  readonly onChange: () => void
}): (() => void) => {
  const observer = new MutationObserver(onChange)
  observer.observe(document.body, { attributeFilter: [attribute] })

  return () => {
    observer.disconnect()
  }
}
