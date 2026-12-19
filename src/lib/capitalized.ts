const LOWERCASE_START = /^\p{Ll}/u

export const capitalized = (text: string): string => text.replace(LOWERCASE_START, (letter) => letter.toUpperCase())
