import { createIsomorphicFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"
import { tableZodSchemas } from "~/src/integrations/tanstack-table/table.zod"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import type { Pagination } from "~/src/modules/_core/types/pagination"

import { writeCookie } from "~/src/lib/browser/write-cookie"
import { decodeJson } from "~/src/lib/encoding/decode-json"
import { readCookie } from "~/src/lib/http/cookie"

const stored = new Map<
  string,
  {
    readonly preferences: Table["preferences"]
    readonly raw: string
  }
>()

const keptForTheVisit = new Map<string, Table["preferences"]>()

const listeners = new Set<() => void>()

const cookieName = (id: string): string => `${TABLE.COOKIE.PREFIX}${id}`

const cookieHeader = createIsomorphicFn()
  .server(() => getRequest().headers.get("cookie"))
  .client(() => globalThis.document.cookie)

interface CookieRead {
  readonly header: string | null
  readonly id: string
}

const storedValue = ({ header, id }: CookieRead): string => readCookie({ header, name: cookieName(id) }) ?? ""

const parse = (raw: string): Table["preferences"] => {
  const [preferences = {}] = decodeJson({ schema: tableZodSchemas.preferences, text: raw })

  return preferences
}

const cookiePreferences = ({ header, id }: CookieRead): Table["preferences"] => {
  const raw = storedValue({ header, id })

  const known = stored.get(id)
  if (known?.raw === raw) {
    return known.preferences
  }

  const preferences = parse(raw)
  stored.set(id, { preferences, raw })

  return preferences
}

const preferencesIn = ({ header, id }: CookieRead): Table["preferences"] => keptForTheVisit.get(id) ?? cookiePreferences({ header, id })

export const browserPreferences = (id: string): Table["preferences"] => preferencesIn({ header: globalThis.document.cookie, id })

export const requestPreferences = (id: string): Table["preferences"] => preferencesIn({ header: cookieHeader(), id })

const storedCookie = (preferences: Table["preferences"]) => {
  if (Object.keys(preferences).length === 0) {
    return { maxAge: 0, value: "" }
  }

  return { maxAge: TABLE.PREFERENCES_COOKIE_MAX_AGE, value: JSON.stringify(preferences) }
}

const notify = (): void => {
  for (const listener of listeners) {
    listener()
  }
}

export const savePreferences = ({ id, preferences }: { readonly id: string; readonly preferences: Table["preferences"] }): void => {
  const { maxAge, value } = storedCookie(preferences)
  if (encodeURIComponent(value).length <= TABLE.COOKIE.MAX_VALUE_LENGTH) {
    writeCookie({ name: cookieName(id), options: { maxAge }, value })
  }

  if (storedValue({ header: globalThis.document.cookie, id }) === value) {
    keptForTheVisit.delete(id)
  } else {
    keptForTheVisit.set(id, preferences)
  }

  notify()
}

export const previewPreferences = ({ change, id }: { readonly change: Table["preferences"]; readonly id: string }): void => {
  keptForTheVisit.set(id, { ...browserPreferences(id), ...change })
  notify()
}

export const watchPreferences = (listener: () => void): (() => void) => {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

export const dataGridPageSize = (id: string): Pagination["pageSize"] => requestPreferences(id).pageSize ?? PAGINATION.PAGE_SIZE.DEFAULT
