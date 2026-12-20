export const POST_CARD_CLASSES = {
  CARD: "group relative isolate flex overflow-hidden rounded-lg border border-border bg-card transition-[border-color,translate,box-shadow] duration-300 ease-exp hover:border-ring/40 hover:shadow-[0_24px_48px_-24px_oklch(0_0_0/0.7)] motion-safe:hover:-translate-y-0.5",
  COVER: "size-full transition-transform duration-700 ease-exp motion-safe:group-hover:scale-103",
  TITLE_LINK: "after:absolute after:inset-0 after:z-10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
} as const
