export const LOCALE_SUGGESTION_STORAGE = { KEY: "locale-suggestion", SETTLED: "settled" } as const

export const isLocaleSuggestionSettled = (): boolean => localStorage.getItem(LOCALE_SUGGESTION_STORAGE.KEY) !== null

export const settleLocaleSuggestion = (): void => {
  localStorage.setItem(LOCALE_SUGGESTION_STORAGE.KEY, LOCALE_SUGGESTION_STORAGE.SETTLED)
}
