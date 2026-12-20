export const revealSelectedTab = (tab: HTMLElement | null): void => {
  const list = tab?.parentElement
  if (tab?.getAttribute("aria-selected") !== "true" || !list) {
    return
  }

  list.scrollLeft += Math.max(0, tab.getBoundingClientRect().right - list.getBoundingClientRect().right)
}
