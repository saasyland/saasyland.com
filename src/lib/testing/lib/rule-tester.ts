import { RuleTester } from "vite-plus/lint/plugins-dev"
import { expect, it } from "vite-plus/test"

const itAsserting = (text: string, run: () => void): void => {
  it(text, () => {
    expect(run).not.toThrow()
  })
}

export const createRuleTester = (): RuleTester => {
  RuleTester.it = itAsserting

  return new RuleTester({ languageOptions: { parserOptions: { lang: "tsx" } } })
}
