import { SEARCH } from "~/src/modules/_core/constants/search"

export const storeRecentCommands = (commands: readonly object[]): void => {
  globalThis.localStorage.setItem(SEARCH.RECENT_COMMANDS.STORAGE_KEY, JSON.stringify(commands))
}
