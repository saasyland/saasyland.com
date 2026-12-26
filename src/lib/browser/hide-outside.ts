const elementsOutside = (element: Element): Element[] => {
  const { parentElement } = element

  if (parentElement && element !== document.body) {
    return [...[...parentElement.children].filter((sibling) => sibling !== element), ...elementsOutside(parentElement)]
  }

  return []
}

export const hideOutside = (element: Element): (() => void) => {
  const hidden = elementsOutside(element).filter((outside) => !outside.hasAttribute("aria-hidden"))

  for (const outside of hidden) {
    outside.setAttribute("aria-hidden", "true")
  }

  return () => {
    for (const outside of hidden) {
      outside.removeAttribute("aria-hidden")
    }
  }
}
