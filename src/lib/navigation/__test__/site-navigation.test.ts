import { describe, expect, it } from "vite-plus/test"

import { SITE_NAVIGATION } from "~/src/modules/_core/constants/site-navigation"

import { siteNavigation } from "~/src/lib/navigation/site-navigation"

const WORKSPACE = "/workspace"

describe(siteNavigation, () => {
  it("leads the entries with a signed-in label to the workspace and leaves the others as they are", () => {
    const { footer, header } = siteNavigation(WORKSPACE)

    const entries = [...SITE_NAVIGATION.HEADER, ...SITE_NAVIGATION.FOOTER.flatMap(({ links }) => links)]
    const shown = [...header, ...footer.flatMap(({ links }) => links)]

    expect(footer.map(({ key }) => key)).toStrictEqual(SITE_NAVIGATION.FOOTER.map(({ key }) => key))
    expect(shown.map(({ label }) => label)).toStrictEqual(entries.map(({ label }) => label))

    const workspaceLabels = new Set(entries.filter(({ signedIn }) => signedIn).map(({ label }) => label))

    expect(new Set(shown.filter(({ label }) => workspaceLabels.has(label)).map(({ to }) => to))).toStrictEqual(new Set([WORKSPACE]))
    expect(shown.filter(({ label }) => !workspaceLabels.has(label))).toStrictEqual(
      entries.filter(({ label }) => !workspaceLabels.has(label)),
    )
  })

  it("keeps the menus as they are listed for a visitor without a workspace", () => {
    expect(siteNavigation()).toStrictEqual({ footer: SITE_NAVIGATION.FOOTER, header: SITE_NAVIGATION.HEADER })
  })
})
