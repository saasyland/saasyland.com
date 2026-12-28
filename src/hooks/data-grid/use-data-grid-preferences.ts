import { useSyncExternalStore } from "react"

import {
  browserPreferences,
  previewPreferences,
  requestPreferences,
  savePreferences,
  watchPreferences,
} from "~/src/integrations/tanstack-table/table.preferences"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

export const useDataGridPreferences = (id: string) => {
  const preferences = useSyncExternalStore(
    watchPreferences,
    () => browserPreferences(id),
    () => requestPreferences(id),
  )

  return {
    commit: () => {
      savePreferences({ id, preferences: browserPreferences(id) })
    },

    preferences,

    preview: (change: Table["preferences"]) => {
      previewPreferences({ change, id })
    },

    reset: () => {
      savePreferences({ id, preferences: {} })
    },

    update: (change: Table["preferences"]) => {
      savePreferences({ id, preferences: { ...browserPreferences(id), ...change } })
    },
  }
}
