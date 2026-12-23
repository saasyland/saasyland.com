import { staticTestImports } from "~/src/platform/lint/static-test-imports"
import { createRuleTester } from "~/src/platform/testing/lib/rule-tester"

const ruleTester = createRuleTester()

const reload = { messageId: "reload" }

const dynamicImport = { messageId: "dynamicImport" }

const VI = 'import { vi } from "vite-plus/test"\n'

ruleTester.run("static-test-imports", staticTestImports, {
  invalid: [
    { code: `${VI}vi.resetModules()`, errors: [reload] },
    { code: `${VI}vi.doMock(import("~/src/a"), () => ({}))`, errors: [reload, dynamicImport] },
    { code: `${VI}vi.doMock("~/src/a", () => ({}))`, errors: [reload] },
    { code: `${VI}const a = await import("~/src/a")`, errors: [dynamicImport] },
    { code: 'const load = () => import("~/src/a")', errors: [dynamicImport] },
    { code: `${VI}vi.mock(import("~/src/a"), async () => import("~/src/b"))`, errors: [dynamicImport] },
    { code: `${VI}vi.mock("~/src/a", () => ({ b: import("~/src/b") }))`, errors: [dynamicImport] },
    { code: `${VI}vi.doUnmock(import("~/src/a"))`, errors: [reload, dynamicImport] },
    { code: `${VI}const a = await vi.importActual("~/src/a")`, errors: [dynamicImport] },
    { code: `${VI}const a = await vi.importMock("~/src/a")`, errors: [dynamicImport] },
    { code: 'import { vi as mocks } from "vite-plus/test"\nmocks.resetModules()', errors: [reload] },
  ],
  valid: [
    `${VI}vi.mock(import("~/src/a"))`,
    `${VI}vi.mock(import("~/src/a"), async (importOriginal) => ({ ...(await importOriginal()) }))`,
    `${VI}vi.mock("~/src/a", () => ({ a: vi.fn() }))`,
    `${VI}vi.unmock(import("~/src/a"))`,
    `${VI}vi.stubEnv("MODE", "test")`,
    'import { a } from "~/src/a"\nconst b = a()',
    'type Imported = typeof import("~/src/a")',
    'import { vi } from "./vi"\nvi.resetModules()',
    `${VI}modules.resetModules()`,
  ],
})
