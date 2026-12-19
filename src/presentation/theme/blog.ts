export const POST_CARD_CLASSES = {
  CARD: "group relative isolate flex overflow-hidden rounded-lg border border-border bg-card transition-[border-color,translate,box-shadow] duration-300 ease-exp hover:border-ring/40 hover:shadow-[0_24px_48px_-24px_oklch(0_0_0/0.7)] motion-safe:hover:-translate-y-0.5",
  COVER: "size-full transition-transform duration-700 ease-exp motion-safe:group-hover:scale-103",
  TITLE_LINK: "after:absolute after:inset-0 after:z-10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
} as const

const FINDER_FOCUS =
  "focus-visible:border-transparent focus-visible:ring-0 data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:outline-ring"

export const POST_FINDER_CLASSES = {
  FOCUS: FINDER_FOCUS,
  LABEL: "text-label text-muted-foreground uppercase",
  OPTION: `h-auto w-full min-w-0 cursor-pointer justify-between gap-3 rounded-none border-0 border-l border-border py-1.5 pr-1 pl-4 text-left text-body-sm font-normal whitespace-normal text-muted-foreground transition-colors duration-200 ease-exp hover:border-ring hover:bg-transparent hover:text-foreground data-focus-visible:-outline-offset-2 data-selected:border-ring data-selected:bg-transparent data-selected:text-foreground ${FINDER_FOCUS}`,
} as const
