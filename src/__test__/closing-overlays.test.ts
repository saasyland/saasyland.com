import { globSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

const COMPONENT_FILES = globSync("src/**/*.tsx", { exclude: ["src/**/__test__/**", "src/platform/testing/**"] })
const CLASS_STRING = /"[^"\n]*data-exiting:[^"\n]*"/gu
const EXIT_UTILITY = /data-exiting:(?!pointer-events-none[\s"])/u
const PASS_THROUGH = /[\s"]data-exiting:pointer-events-none[\s"]/u

const overlaysThatCatchPresses = (source: string): string[] =>
  [...source.matchAll(CLASS_STRING)]
    .map(([classes]) => classes)
    .filter((classes) => EXIT_UTILITY.test(classes) && !PASS_THROUGH.test(classes))

describe("closing overlays", () => {
  it.each([
    '"fixed inset-0 data-exiting:animate-out data-exiting:fade-out-0"',
    '"transition data-exiting:opacity-0 data-[side=bottom]:data-exiting:translate-y-10"',
    '"data-exiting:animate-out data-[side=top]:data-exiting:pointer-events-none"',
  ])("finds a class string that styles an overlay's exit but lets it keep taking presses: %s", (source) => {
    expect(overlaysThatCatchPresses(source)).toHaveLength(1)
  })

  it.each([
    'cn("z-50 data-exiting:pointer-events-none data-exiting:animate-out data-exiting:fade-out-0")',
    '"transition data-entering:opacity-0 data-exiting:pointer-events-none data-exiting:opacity-0"',
    '"data-entering:animate-in data-entering:fade-in-0"',
  ])("passes a class string whose exit lets presses through, and one with no exit: %s", (source) => {
    expect(overlaysThatCatchPresses(source)).toStrictEqual([])
  })

  it("runs on every class string in src, so a press made while an overlay closes reaches what lies under it", () => {
    expect(COMPONENT_FILES.filter((file) => overlaysThatCatchPresses(readFileSync(file, "utf8")).length > 0)).toStrictEqual([])
  })
})
