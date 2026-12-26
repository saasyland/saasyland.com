import { describe, expect, it } from "vite-plus/test"

import { abbreviationHyphenProblems } from "~/src/lib/checks/abbreviation-hyphens"

const joined = (compound: string): string =>
  `joins the abbreviations “${compound}” with an ordinary hyphen, where a line can break inside the term; use its longer form`

describe("abbreviationHyphenProblems", () => {
  it.each([
    { compound: "USt-IdNr", text: "Gib beim Checkout deine USt-IdNr. an." },
    { compound: "NIF-IVA", text: "Añade tu NIF-IVA al pagar." },
    { compound: "DKIM-SPF", text: "Ein DKIM-SPF-Eintrag" },
    { compound: "B2B-API", text: "the B2B-API" },
  ])("fails $compound", ({ compound, text }) => {
    expect(abbreviationHyphenProblems(text)).toStrictEqual([joined(compound)])
  })

  it.each([
    "Gib beim Checkout deine Umsatzsteuer-ID an.",
    "E-Mail-Adresse, CI-Lauf, KI-Agent and D1-Datenbank",
    "SHA-256-Hash and UTF-8",
    "B2B-SaaS and OAuth-PKCE",
    "Better-T-Stack and GitHub-Actions",
    "NIF-IVAaa",
    "CI/CD",
  ])("passes %s", (text) => {
    expect(abbreviationHyphenProblems(text)).toStrictEqual([])
  })
})
