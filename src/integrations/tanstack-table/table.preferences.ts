import { createIsomorphicFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"
import * as zod from "zod"

import { DATA_GRID_DENSITIES, DATA_GRID_PIN, PREFERENCES_COOKIE_MAX_AGE } from "~/src/integrations/tanstack-table/table.constants"

import { DATA_GRID_COOKIE } from "~/src/modules/_core/constants/data-grid"
import { DEFAULT_PAGE_SIZE, PAGE_SIZES, type PageSize } from "~/src/modules/_core/constants/pagination"

import { decodeJson } from "~/src/lib/encoding/decode-json"
import { readCookie, serializeCookie } from "~/src/lib/http/cookie"

const columnIds = zod.array(zod.string())

const preferencesSchema = zod.object({
  columnOrder: columnIds.optional(),
  columnPinning: zod.object({ [DATA_GRID_PIN.END]: columnIds, [DATA_GRID_PIN.START]: columnIds }).optional(),
  columnSizing: zod.record(zod.string(), zod.number().positive()).optional(),
  columnVisibility: zod.record(zod.string(), zod.boolean()).optional(),
  density: zod.enum(DATA_GRID_DENSITIES).optional(),
  pageSize: zod.literal(PAGE_SIZES).optional(),
})

export type DataGridPreferences = zod.infer<typeof preferencesSchema>

interface StoredPreferences {
  readonly preferences: DataGridPreferences
  readonly raw: string
}

const stored = new Map<string, StoredPreferences>()

const keptForTheVisit = new Map<string, DataGridPreferences>()

const listeners = new Set<() => void>()

const cookieName = (id: string): string => `${DATA_GRID_COOKIE.PREFIX}${id}`

const cookieHeader = createIsomorphicFn()
  .server(() => getRequest().headers.get("cookie"))
  .client(() => globalThis.document.cookie)

interface CookieRead {
  readonly header: string | null
  readonly id: string
}

const storedValue = ({ header, id }: CookieRead): string => readCookie({ header, name: cookieName(id) }) ?? ""

const parse = (raw: string): DataGridPreferences => {
  const [preferences] = decodeJson(raw)

  return preferencesSchema.safeParse(preferences).data ?? {}
}

const cookiePreferences = ({ header, id }: CookieRead): DataGridPreferences => {
  const raw = storedValue({ header, id })

  const known = stored.get(id)
  if (known?.raw === raw) {
    return known.preferences
  }

  const preferences = parse(raw)
  stored.set(id, { preferences, raw })

  return preferences
}

const preferencesIn = ({ header, id }: CookieRead): DataGridPreferences => keptForTheVisit.get(id) ?? cookiePreferences({ header, id })

export const browserPreferences = (id: string): DataGridPreferences => preferencesIn({ header: globalThis.document.cookie, id })

export const requestPreferences = (id: string): DataGridPreferences => preferencesIn({ header: cookieHeader(), id })

const valueOf = (preferences: DataGridPreferences): string => {
  if (Object.keys(preferences).length === 0) {
    return ""
  }

  return JSON.stringify(preferences)
}

const notify = (): void => {
  for (const listener of listeners) {
    listener()
  }
}

export const savePreferences = ({ id, preferences }: { readonly id: string; readonly preferences: DataGridPreferences }): void => {
  const value = valueOf(preferences)
  if (encodeURIComponent(value).length <= DATA_GRID_COOKIE.MAX_VALUE_LENGTH) {
    const maxAge = value === "" ? 0 : PREFERENCES_COOKIE_MAX_AGE
    globalThis.document.cookie = serializeCookie({
      name: cookieName(id),
      options: { maxAge, secure: globalThis.location.protocol === "https:" },
      value,
    })
  }

  if (storedValue({ header: globalThis.document.cookie, id }) === value) {
    keptForTheVisit.delete(id)
  } else {
    keptForTheVisit.set(id, preferences)
  }

  notify()
}

export const previewPreferences = ({ change, id }: { readonly change: DataGridPreferences; readonly id: string }): void => {
  keptForTheVisit.set(id, { ...browserPreferences(id), ...change })
  notify()
}

export const watchPreferences = (listener: () => void): (() => void) => {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

export const dataGridPageSize = (id: string): PageSize => requestPreferences(id).pageSize ?? DEFAULT_PAGE_SIZE
