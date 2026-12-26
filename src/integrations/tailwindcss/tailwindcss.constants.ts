export const CLASS_ATTRIBUTE = /(?<=\bclass(?:Name)?=\\?["'])[^"']*/gu
export const CLASS_PROP = /class(?:Name)?$/iu
export const CLASS_SELECTOR = /^\.(?:\\[\da-f]{1,6} ?|\\.|[\w\u0080-\uFFFF-])+/iu
export const CLASS_TOKEN = /\S+/gu
export const EXCLUSIONS_FILE = ".source/tailwind-exclusions.css"
export const MARKER_CLASS = /^(?:group|peer)(?:\/|$)/u
export const PRIMITIVE_IMPORT = /~\/src\/presentation\/components\/shadcn\/(?<name>[a-z-]+)["/]/gu
export const QUOTE_LENGTH = 1
export const ROOT_FONT_SIZE_PX = 16
export const SHADCN_DIRECTORY = "src/presentation/components/shadcn"
export const SOURCE_DIRECTORY = "src"
export const STYLESHEET_REQUEST = /\/src\/presentation\/styles\/globals\.css(?:\?.*)?$/u
export const TAILWIND_IMPORT = '@import "tailwindcss";'
export const TAILWIND_STYLESHEET = "./src/presentation/styles/globals.css"
export const TEST_SOURCES = ["src/**/*.{test,spec}.{ts,tsx}", "src/**/__test__/**", "src/lib/testing/**"]
