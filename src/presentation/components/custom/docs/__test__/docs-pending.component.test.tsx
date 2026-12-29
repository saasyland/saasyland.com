import type { ReactElement } from "react"

import { describe, expect, it } from "vite-plus/test"

import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { DocsPagePending } from "~/src/presentation/components/custom/docs/docs-page-pending"
import { DocsPending } from "~/src/presentation/components/custom/docs/docs-pending"

import { ROUTES } from "~/src/routes"

const BREADCRUMB = 1

const skeletonsIn = (container: HTMLElement): number => container.querySelectorAll('[data-slot="skeleton"]').length

const skeletonAt = ({ path, ui }: { readonly path: string; readonly ui: ReactElement }): HTMLElement =>
  renderWithRouter({ router: createTestRouter({ path }), ui }).container

describe("docs page skeletons", () => {
  it("marks the article of a page as the busy region and draws its breadcrumb, which the docs home does not have", () => {
    const page = skeletonAt({ path: ROUTES.DOCS.GETTING_STARTED, ui: <DocsPagePending /> })
    const home = skeletonAt({ path: ROUTES.DOCS.INDEX, ui: <DocsPagePending /> })

    expect(page.querySelectorAll('main[aria-busy="true"]')).toHaveLength(1)
    expect(home.querySelectorAll('main[aria-busy="true"]')).toHaveLength(1)
    expect(skeletonsIn(page)).toBe(skeletonsIn(home) + BREADCRUMB)
  })
})

describe("docs layout skeleton", () => {
  it.each([ROUTES.DOCS.INDEX, "/pl-PL/docs"])("draws the docs home without a breadcrumb at %s, as a single busy region", (path) => {
    const home = skeletonAt({ path, ui: <DocsPending /> })

    expect(home.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(skeletonsIn(home)).toBe(skeletonsIn(skeletonAt({ path: ROUTES.DOCS.GETTING_STARTED, ui: <DocsPending /> })) - BREADCRUMB)
  })
})
