import { useSyncExternalStore } from "react"

import {
  type DataGridPreferences,
  browserPreferences,
  previewPreferences,
  requestPreferences,
  savePreferences,
  watchPreferences,
} from "~/src/integrations/tanstack-table/table.preferences"

export interface DataGridPreferencesState {
  readonly commit: () => void
  readonly preferences: DataGridPreferences
  readonly preview: (change: DataGridPreferences) => void
  readonly reset: () => void
  readonly update: (change: DataGridPreferences) => void
}

export const useDataGridPreferences = (id: string): DataGridPreferencesState => {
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

    preview: (change) => {
      previewPreferences({ change, id })
    },

    reset: () => {
      savePreferences({ id, preferences: {} })
    },

    update: (change) => {
      savePreferences({ id, preferences: { ...browserPreferences(id), ...change } })
    },
  }
}
