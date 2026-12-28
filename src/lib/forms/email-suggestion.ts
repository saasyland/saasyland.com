import { EMAIL_DOMAINS } from "~/src/modules/_core/constants/email-domains"

const EMAIL_SEPARATOR = "@"
const MAX_TYPOS = 2
const LETTERS_PER_TYPO = 4
const KNOWN_DOMAINS = new Set<string>(EMAIL_DOMAINS)
const SWAPPED_LETTERS = 2

const isWithinTypos = ({ known, typed, typos }: { readonly known: string; readonly typed: string; readonly typos: number }): boolean => {
  if (typed === known) {
    return true
  }

  const [letter] = known
  if (letter && typed.startsWith(letter)) {
    return isWithinTypos({ known: known.slice(1), typed: typed.slice(1), typos })
  }

  const isSwapped = typed.startsWith(known.charAt(1)) && known.startsWith(typed.charAt(1))
  const letters = isSwapped ? SWAPPED_LETTERS : 1
  const extraLetter = { known, typed: typed.slice(1) }
  const missingLetter = { known: known.slice(1), typed }
  const wrongLetters = { known: known.slice(letters), typed: typed.slice(letters) }

  return typos > 0 && [extraLetter, missingLetter, wrongLetters].some((rest) => isWithinTypos({ ...rest, typos: typos - 1 }))
}

export const suggestEmail = (email: string): string => {
  const separator = email.lastIndexOf(EMAIL_SEPARATOR)
  const domain = email.slice(separator + 1).toLowerCase()

  if (separator < 1 || KNOWN_DOMAINS.has(domain)) {
    return ""
  }

  for (let typos = 1; typos <= MAX_TYPOS; typos += 1) {
    const [closest, ...others] = EMAIL_DOMAINS.filter(
      (known) => known.length >= typos * LETTERS_PER_TYPO && isWithinTypos({ known, typed: domain, typos }),
    )

    if (closest) {
      return others.length === 0 ? `${email.slice(0, separator)}${EMAIL_SEPARATOR}${closest}` : ""
    }
  }

  return ""
}
