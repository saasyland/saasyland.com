import { expect, it } from "vite-plus/test"

import { FOOTER_NAVIGATION, HEADER_NAVIGATION } from "~/src/data/navigation"

import { siteNavigation } from "~/src/lib/site-navigation"

const WORKSPACE = "/workspace"

it("leads the entries with a signed-in label to the workspace and leaves the others as they are", () => {
  const { footer, header } = siteNavigation(WORKSPACE)

  const entries = [...HEADER_NAVIGATION, ...FOOTER_NAVIGATION.flatMap(({ links }) => links)]
  const shown = [...header, ...footer.flatMap(({ links }) => links)]

  expect(footer.map(({ key }) => key)).toStrictEqual(FOOTER_NAVIGATION.map(({ key }) => key))
  expect(shown.map(({ to }) => to)).toStrictEqual(entries.map((entry) => ("signedIn" in entry ? WORKSPACE : entry.to)))
  expect(shown.map(({ label }) => label)).toStrictEqual(entries.map(({ label }) => label))
})

it("keeps the menus as they are listed for a visitor without a workspace", () => {
  expect(siteNavigation()).toStrictEqual({ footer: FOOTER_NAVIGATION, header: HEADER_NAVIGATION })
})
