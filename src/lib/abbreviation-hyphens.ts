const ABBREVIATION = String.raw`(?=[\p{L}\p{N}]*?\p{Lu}[\p{L}\p{N}]*?\p{Lu})(?![\p{L}\p{N}]*?\p{Ll}{2})[\p{L}\p{N}]+`

const JOINED_ABBREVIATIONS = new RegExp(String.raw`(?<![\p{L}\p{N}])${ABBREVIATION}-${ABBREVIATION}(?![\p{L}\p{N}])`, "gu")

export const abbreviationHyphenProblems = (text: string): string[] =>
  [...text.matchAll(JOINED_ABBREVIATIONS)].map(
    ([compound]) =>
      `joins the abbreviations “${compound}” with an ordinary hyphen, where a line can break inside the term; use its longer form`,
  )
