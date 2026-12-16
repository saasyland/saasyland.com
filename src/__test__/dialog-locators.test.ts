import { globSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

const BROWSER_TEST_FILES = globSync("e2e/**/*.ts", { exclude: ["e2e/**/__screenshots__/**"] })
const DIALOG_LOCATOR = /getByRole\(\s*(?<quote>["'`])(?:alert)?dialog\k<quote>\s*(?:,[^)]*)?\)/gu
const NAME_OPTION = /[{,]\s*name\s*[:,}]/u

const unnamedDialogs = (source: string): string[] =>
  [...source.matchAll(DIALOG_LOCATOR)].map(([locator]) => locator).filter((locator) => !NAME_OPTION.test(locator))

describe("dialog locators", () => {
  it.each([
    'const dialog = page.getByRole("dialog")',
    'await page.getByRole("alertdialog").getByRole("button", { name: "Delete course" }).click()',
    "page.getByRole('dialog', { exact: true })",
    'page.getByRole("dialog", options)',
  ])("finds a dialog locator without a name, which a second dialog that is still closing would also match: %s", (source) => {
    expect(unnamedDialogs(source)).toHaveLength(1)
  })

  it.each([
    'page.getByRole("dialog", { name: coursesMessages.chapter.add })',
    'page.getByRole("alertdialog", {\n  exact: true,\n  name: removal.title.replace("{code}", code),\n})',
    'page.getByRole("dialog", { name })',
    'page.getByRole("button", { name: "Open the dialog" })',
  ])("passes a dialog locator that names its dialog, and other roles: %s", (source) => {
    expect(unnamedDialogs(source)).toStrictEqual([])
  })

  it("runs on every browser test, so a dialog that is still closing never makes a locator match two dialogs", () => {
    expect(BROWSER_TEST_FILES.filter((file) => unnamedDialogs(readFileSync(file, "utf8")).length > 0)).toStrictEqual([])
  })
})
