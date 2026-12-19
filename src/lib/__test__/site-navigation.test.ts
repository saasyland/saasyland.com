import { expect, it } from "vite-plus/test"

import { FOOTER_NAVIGATION, HEADER_NAVIGATION } from "~/src/data/navigation"

import { signedInNavigation } from "~/src/lib/site-navigation"

const WORKSPACE = "/workspace"

it("leads the entries with a signed-in label to the workspace and leaves the others as they are", () => {
  const { footer, header } = signedInNavigation(WORKSPACE)

  const entries = [...HEADER_NAVIGATION, ...FOOTER_NAVIGATION.flatMap(({ links }) => links)]
  const shown = [...header, ...footer.flatMap(({ links }) => links)]

  expect(footer.map(({ key }) => key)).toStrictEqual(FOOTER_NAVIGATION.map(({ key }) => key))
  expect(shown.filter(({ signedIn }) => signedIn !== undefined).map(({ to }) => to)).toStrictEqual(
    entries.filter(({ signedIn }) => signedIn !== undefined).map(() => WORKSPACE),
  )
  expect(shown.filter(({ signedIn }) => signedIn === undefined)).toStrictEqual(entries.filter(({ signedIn }) => signedIn === undefined))
})
