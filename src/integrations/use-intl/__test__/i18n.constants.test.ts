import { globSync, readFileSync, readdirSync } from "node:fs"
import { basename } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { shippedFiles } from "~/src/lib/testing/lib/import-closure"

const SIGNED_IN_ROUTE = /^src\/routes\/(?:admin|app)\./u
const QUOTED_KEY = /["`][\w-]+(?:\.[\w-]+)+/gu
const NAMESPACES_FILE = "src/integrations/use-intl/i18n.namespaces.ts"

const namespacesIn = (group: object): string[] =>
  Object.values(group).flatMap((entry: string | object) => (typeof entry === "string" ? [entry] : namespacesIn(entry)))

describe("the message files", () => {
  it("names every message file once, and no file that does not exist", () => {
    const files = readdirSync(`messages/${I18N.DEFAULT_LOCALE}`).map((file) => basename(file, I18N.MESSAGES.FILE_EXTENSION))

    const namespaces = namespacesIn(NAMESPACES)

    expect(new Set(namespaces)).toStrictEqual(new Set(files))
    expect(namespaces).toHaveLength(files.length)
  })

  it("loads no signed-in namespace and no email with every page", () => {
    expect(I18N.ROOT_NAMESPACES.filter((namespace) => namespacesIn(I18N.SIGNED_IN_NAMESPACES).includes(namespace))).toStrictEqual([])
    expect(I18N.ROOT_NAMESPACES.filter((namespace) => namespacesIn(NAMESPACES.EMAILS).includes(namespace))).toStrictEqual([])
  })

  it("reads a signed-in namespace on no page outside the app and the admin console, whose layouts load them", () => {
    const pages = globSync("src/routes/*.tsx").filter((route) => !SIGNED_IN_ROUTE.test(route))

    const leaks = [...shippedFiles(pages)]
      .filter((file) => file !== NAMESPACES_FILE)
      .flatMap((file) => [...readFileSync(file, "utf8").matchAll(QUOTED_KEY)].map(([key]) => ({ file, key: `${key.slice(1)}.` })))
      .filter(({ key }) => I18N.SIGNED_IN_NAMESPACES.some((namespace) => key.startsWith(`${namespace}.`)))

    expect(leaks).toStrictEqual([])
  })
})
