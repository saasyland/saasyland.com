export const BROWSER_FALLBACK_LAYER = "properties"
export const CODE_POINTS = /^U\+(?<first>[\da-f?]+)(?:-(?<last>[\da-f]+))?$/iu
export const CODE_POINT_WILDCARD = /\?/gu
export const ESCAPED_CSS_CHARACTER = /\\(?<character>.)/gu
export const FONT_FACE = /@font-face\s*\{(?<body>[^}]*)\}/gu
export const FONT_FACE_FAMILY = /font-family:\s*["']?(?<family>[^\s;"'](?:[^;"']*[^\s;"'])?)["']?\s*;/u
export const FONT_FACE_SOURCE = /src:\s*url\(["']?(?<url>[^"')]+)["']?\)/u
export const FONT_FACE_UNICODE_RANGE = /unicode-range:\s*(?<unicodeRange>[^;\s][^;]*);/u

export const FONT_FAMILY = {
  JAPANESE: "Noto Sans JP Variable",
  MONO: "Geist Mono",
  SANS: "Geist",
} as const

export const HEXADECIMAL = 16
export const HIGHEST_HEX_DIGIT = "F"

export const ICO = {
  BITS_PER_PIXEL: 32,
  COLOR_PLANES: 1,
  ENTRY_BYTES: 16,
  HEADER_BYTES: 6,
  LARGEST_SIZE: 256,
  TYPE: 1,
} as const

export const ICO_ENTRY_OFFSETS = { BITS_PER_PIXEL: 6, BYTES: 8, COLOR_PLANES: 4, HEIGHT: 1, OFFSET: 12, WIDTH: 0 } as const
export const ICO_HEADER_OFFSETS = { COUNT: 4, TYPE: 2 } as const
export const JAPANESE_FONT_PACKAGE = "node_modules/@fontsource-variable/noto-sans-jp"

export const FONT_SOURCES = [
  { directory: "public", stylesheet: "src/presentation/styles/fonts.css" },
  { directory: JAPANESE_FONT_PACKAGE, stylesheet: `${JAPANESE_FONT_PACKAGE}/index.css` },
] as const

export const LOWEST_HEX_DIGIT = "0"
export const RANGE_LIST_SEPARATOR = ","
export const RGBA_PIXELS = { CHANNELS: 4, FORMAT: "raw" } as const
export const THEME_SELECTOR = ":root"
export const WHITESPACE = /\s+/u
