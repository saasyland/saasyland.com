const FINDER_FOCUS =
  "focus-visible:border-transparent focus-visible:ring-0 data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:outline-ring"

export const POST_CARD_CLASSES = {
  CARD: "group relative isolate flex overflow-hidden rounded-lg border border-border bg-card transition-[border-color,translate,box-shadow] duration-300 ease-exp hover:border-ring/40 hover:shadow-[0_24px_48px_-24px_oklch(0_0_0/0.7)] motion-safe:hover:-translate-y-0.5",
  COVER: "size-full transition-transform duration-700 ease-exp motion-safe:group-hover:scale-103",
  TITLE_LINK: "after:absolute after:inset-0 after:z-10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
} as const

export const POST_FINDER_CLASSES = {
  BAR: "sticky top-header z-30 -mx-6 border-b border-border bg-background/72 px-6 py-3 backdrop-blur-xl md:-mx-10 md:px-10 lg:static lg:z-auto lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none",
  BODY: "custom-scrollbar hidden lg:mt-4 lg:-mr-3 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:gap-5 lg:overflow-y-auto lg:pr-3",
  FOCUS: FINDER_FOCUS,
  INDEX: "flex min-h-32 flex-1 flex-col",
  LAYOUT: "mt-8 md:mt-10 lg:mt-16 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-x-12 xl:grid-cols-[16rem_minmax(0,1fr)] xl:gap-x-16",
  MAIN: "mt-10 min-w-0 md:mt-14 lg:mt-0",
  OPTION: `h-auto w-full min-w-0 cursor-pointer justify-between gap-3 rounded-none border-0 border-l border-border py-1.5 pr-1 pl-4 text-left text-body-sm font-normal whitespace-normal text-muted-foreground transition-colors duration-200 ease-exp hover:border-ring hover:bg-transparent hover:text-foreground data-focus-visible:-outline-offset-2 data-selected:border-ring data-selected:bg-transparent data-selected:text-foreground ${FINDER_FOCUS}`,
  PANEL: "lg:sticky lg:top-24 lg:flex lg:max-h-[calc(100dvh-7.5rem)] lg:flex-col",
} as const
