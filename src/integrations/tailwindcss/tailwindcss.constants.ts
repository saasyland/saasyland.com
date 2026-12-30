export const TAILWINDCSS = {
  CLASS_SELECTOR: /^\.(?:\\[\da-f]{1,6} ?|\\.|[\w\u0080-\uFFFF-])+/iu,
  EXCLUSIONS_FILE: ".source/tailwind-exclusions.css",
  IMPORT: '@import "tailwindcss";',
  MARKER_CLASS: /^(?:group|peer)(?:\/|$)/u,
  PRIMITIVE_IMPORT: /~\/src\/presentation\/components\/shadcn\/(?<name>[a-z-]+)["/]/gu,
  ROOT_FONT_SIZE_PX: 16,
  SHADCN_DIRECTORY: "src/presentation/components/shadcn",
  SOURCE_DIRECTORY: "src",
  STYLESHEET: "./src/presentation/styles/globals.css",
  STYLESHEET_REQUEST: /\/src\/presentation\/styles\/globals\.css(?:\?.*)?$/u,
  TEST_SOURCES: ["src/**/*.{test,spec}.{ts,tsx}", "src/**/__test__/**", "src/lib/testing/**"],
} as const
