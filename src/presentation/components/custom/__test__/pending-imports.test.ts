import { globSync } from "node:fs"
import { expect, it } from "vite-plus/test"

import { importClosure, importSpecifiers } from "~/src/platform/testing/lib/import-closure"

const SKELETONS = globSync("src/presentation/components/custom/**/*-pending.tsx").filter((file) => !file.includes("/__test__/"))
const PAGE_PACKAGES = new Set([
  "@polar-sh/checkout/embed",
  "@tanstack/react-form",
  "@tanstack/react-table",
  "motion/react",
  "motion/react-m",
  "recharts",
  "sonner",
])
const CONTROLS = globSync("src/presentation/components/shadcn/*.tsx").filter((file) =>
  importSpecifiers(file).includes("react-aria-components"),
)

it("keeps forms, tables, charts, motion, toasts and the checkout out of the skeletons, which a section draws before the code it stands for has loaded", () => {
  expect(SKELETONS.length).toBeGreaterThan(0)
  expect(importClosure(SKELETONS).filter((file) => importSpecifiers(file).some((specifier) => PAGE_PACKAGES.has(specifier)))).toStrictEqual(
    [],
  )
})

it("keeps the controls built on React Aria Components, such as buttons, dialogs, menus and tabs, out of the skeletons", () => {
  expect(CONTROLS.length).toBeGreaterThan(0)
  expect(importClosure(SKELETONS).filter((file) => CONTROLS.includes(file))).toStrictEqual([])
})
