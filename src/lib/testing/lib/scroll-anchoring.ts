export const scrollAnchoring = (): string => document.documentElement.style.getPropertyValue("overflow-anchor")

export const endScroll = (): void => {
  globalThis.dispatchEvent(new Event("scrollend"))
}
