import { describe, expect, it } from "vite-plus/test"

const MODULE_CONSTANTS = import.meta.glob<Readonly<Record<string, { readonly EMAIL_PURPOSE?: Readonly<Record<string, string>> }>>>(
  "../../../modules/*/*.constants.ts",
  { eager: true },
)

const PURPOSES = Object.values(MODULE_CONSTANTS)
  .flatMap((constants) => Object.values(constants))
  .flatMap(({ EMAIL_PURPOSE = {} }) => Object.values(EMAIL_PURPOSE))

describe("email purposes", () => {
  it("gives every email a module sends a purpose that no other email has, across the modules' constants", () => {
    expect(PURPOSES).not.toHaveLength(0)
    expect(new Set(PURPOSES).size).toBe(PURPOSES.length)
  })
})
