import { SESSION } from "~/src/modules/session/session.constants"

export const isMarkedSignedIn = (): boolean => document.documentElement.hasAttribute(SESSION.ATTRIBUTE)

export const subscribeToSessionMark = (onChange: () => void): (() => void) => {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributeFilter: [SESSION.ATTRIBUTE] })

  return () => {
    observer.disconnect()
  }
}
