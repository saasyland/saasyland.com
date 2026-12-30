import { TABLE } from "~/src/integrations/tanstack-table/table.constants"

import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { writeCookie } from "~/src/lib/browser/write-cookie"
import { readCookie } from "~/src/lib/http/cookie"

interface GridLayout {
  readonly id: string
  readonly layout: object
}

const cookieName = (id: string): string => `${TABLE.COOKIE.PREFIX}${id}`

export const layoutCookie = ({ id, layout }: GridLayout): string => `${cookieName(id)}=${encodeURIComponent(JSON.stringify(layout))}`

export const storeLayout = ({ id, layout }: GridLayout): void => {
  writeCookie({ name: cookieName(id), value: JSON.stringify(layout) })
}

export const storedLayout = (id: string): string | undefined => readCookie({ header: document.cookie, name: cookieName(id) })

export const savedLayout = (id: string) => testingZodSchemas.jsonText.parse(storedLayout(id))
