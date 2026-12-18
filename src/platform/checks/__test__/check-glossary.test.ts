import { describe, expect, it } from "vite-plus/test"

import { checkGlossary } from "~/src/platform/checks/check-glossary"
import { FAILURE_EXIT_CODE } from "~/src/platform/executables"
import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"
import { captureProgramOutput } from "~/src/platform/testing/lib/program-output"

const GERMAN_TIER = "„Stufe” is „Stufe”, which German copy never writes for “tier”; write „Paket” or „Pakete” or „das Paket Complete”"
const POLISH_SUPPORT = "„Wspierane” is „wspierać”, which Polish copy never writes for “support (a format, a provider)”; write „obsługiwać”"

const glossaryRepository = ({ german, polish }: { german: string; polish: string }): string =>
  createContentDirectory({
    "content/courses/basics.json": JSON.stringify(
      { title: { "de-DE": `Jede ${german}`, "en-US": "Every tier", "pl-PL": polish } },
      undefined,
      2,
    ),
    "content/docs/guide.de-DE.mdx": "---\ntitle: Handbuch\n---\n\nDas Handbuch.\n",
    "content/docs/guide.en-US.mdx": "---\ntitle: Stufe\n---\n\nWspierane Stufe.\n",
    "content/docs/guide.pl-PL.mdx": `---\ntitle: ${polish}\n---\n\nPoradnik.\n`,
    "content/docs/meta.pl-PL.json": JSON.stringify({ pages: ["guide"], title: polish }, undefined, 2),
    "messages/de-DE/pages.landing.json": JSON.stringify({ title: `Jede ${german}` }, undefined, 2),
    "messages/en-US/pages.landing.json": JSON.stringify({ title: "Wspierane Stufe" }, undefined, 2),
    "messages/pl-PL/notes.txt": "Wspierane",
    "messages/pl-PL/pages.docs.json": JSON.stringify({ title: polish }, undefined, 2),
  })

describe("checkGlossary", () => {
  it("passes when the German and Polish copy writes only the terms its glossary allows", () => {
    const output = captureProgramOutput()

    checkGlossary(glossaryRepository({ german: "Paket", polish: "Obsługiwane formaty" }))

    expect(output.stdout()).toBe("✅ German and Polish copy uses no term that its glossary never allows.\n")
    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
  })

  it("names every message, page, navigation and course file that writes a term its locale's glossary never allows, and fails", () => {
    const output = captureProgramOutput()

    checkGlossary(glossaryRepository({ german: "Stufe", polish: "Wspierane formaty" }))

    expect(output.stderr()).toBe(
      [
        `messages/de-DE/pages.landing.json:2: ${GERMAN_TIER}`,
        `content/courses/basics.json:3: ${GERMAN_TIER}`,
        `messages/pl-PL/pages.docs.json:2: ${POLISH_SUPPORT}`,
        `content/docs/guide.pl-PL.mdx:2: ${POLISH_SUPPORT}`,
        `content/docs/meta.pl-PL.json:5: ${POLISH_SUPPORT}`,
        `content/courses/basics.json:5: ${POLISH_SUPPORT}`,
        "",
        "6 terms that a glossary in src/platform/translations/ never allows for their locale. Write the term the glossary prefers.",
        "",
      ].join("\n"),
    )
    expect(output.stdout()).toBe("")
    expect(output.exitCode()).toBe(FAILURE_EXIT_CODE)
  })
})
