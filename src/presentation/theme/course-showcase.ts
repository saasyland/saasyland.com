export const COURSE_SHOWCASE_CLASSES = {
  COVER: "row-start-1 md:row-start-2 lg:row-span-3 lg:row-start-1",
  FACTS:
    "col-span-2 row-start-3 mt-3 gap-x-4 text-spec max-md:max-h-[calc(var(--fact-rows)*1lh+(var(--fact-rows)-1)*--spacing(2))] max-md:overflow-y-clip lg:col-span-1 lg:col-start-2 lg:mt-0",
  GRID: "relative grid snap-x snap-mandatory auto-cols-[minmax(88%,1fr)] grid-flow-col gap-3 overflow-x-auto overflow-y-hidden [scrollbar-width:none] max-md:-mx-7 max-md:scroll-px-4 max-md:px-4 md:grid-flow-row md:grid-cols-2 md:gap-4 md:overflow-visible",
  HEADER: "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 md:gap-x-4",
  KICKER:
    "col-start-2 row-start-1 text-label max-md:wrap-break-word md:col-span-2 md:col-start-1 md:mb-3 lg:col-span-1 lg:col-start-2 lg:mb-0 lg:self-end",
  LESSON: "grid grid-cols-[1rem_1.25rem_minmax(0,1fr)] items-start gap-x-3 rounded-md px-2 py-2 text-body-sm",
  LESSONS:
    "mt-4 border-t border-border pt-2 max-md:mb-auto md:group-first/tile:grid md:group-first/tile:auto-cols-fr md:group-first/tile:grid-flow-col md:group-first/tile:gap-x-8",
  LESSON_ITEM: "-mx-2 rounded-md",
  LESSON_META: "col-span-2 col-start-2 mt-2 md:col-span-1 md:col-start-3",
  LESSON_ROWS: ["grid-rows-[auto]", "grid-rows-[repeat(2,auto)]", "grid-rows-[repeat(3,auto)]"],
  LINK: "rounded-sm transition-colors duration-200 ease-exp focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
  MORE: "mt-2 h-lh place-self-start text-body-sm font-medium",
  THUMBNAIL: "aspect-video w-16 shrink-0 overflow-hidden rounded-md border border-border md:w-28",
  TILE: "group/tile grid min-w-0 snap-start rounded-lg border border-border bg-background md:row-span-3 md:grid-rows-subgrid md:first:col-span-2",
  TILE_CONTENT: "flex flex-col p-4 max-md:min-h-phone-tile md:row-span-3 md:grid md:grid-rows-subgrid md:gap-y-0 md:p-6",
  TITLE:
    "col-span-2 row-start-2 mt-3 text-title max-md:wrap-break-word md:col-span-1 md:col-start-2 md:mt-0 lg:mt-1 lg:self-start lg:text-title-lg",
} as const
