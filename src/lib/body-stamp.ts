const NO_STAMP = ""

export const readBodyStamp = (attribute: string): string =>
  typeof document === "undefined" ? NO_STAMP : (document.body.getAttribute(attribute) ?? NO_STAMP)

export const subscribeToBodyStamps = (onChange: () => void): (() => void) => {
  const observer = new MutationObserver(onChange)
  observer.observe(document.body, { attributes: true })

  return () => {
    observer.disconnect()
  }
}
