import { renderHook } from "@testing-library/react"
import { expect, it, vi } from "vite-plus/test"

import { useSiteNavigation } from "~/src/hooks/use-site-navigation"

import { FOOTER_NAVIGATION, HEADER_NAVIGATION } from "~/src/data/navigation"

vi.mock("~/src/hooks/use-visitor-workspace", () => ({ useVisitorWorkspace: undefined }))

it("shows the signed-out menus when no feature contributes a workspace hook", () => {
  const { result } = renderHook(() => useSiteNavigation())

  expect(result.current).toStrictEqual({ footer: FOOTER_NAVIGATION, header: HEADER_NAVIGATION })
})
