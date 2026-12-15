const WHITESPACE = /\s+/u

export const countWords = (text: string): number => text.trim().split(WHITESPACE).length
