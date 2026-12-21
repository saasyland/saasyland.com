import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { SECTION_CLASSES } from "~/src/presentation/components/custom/section-styles"

const ITEMS = ["first", "second", "third", "fourth"] as const

export const ProductPagePending = (): JSX.Element => (
  <div aria-busy="true">
    <section className="relative">
      <div className={SECTION_CLASSES.CONTAINER}>
        <Skeleton className="h-lh w-full max-w-[14ch] scale-y-75 text-headline-peak" />
        <div className="mt-5 flex max-w-2xl flex-col text-lead">
          <Skeleton className="h-lh w-full scale-y-70" />
          <Skeleton className="h-lh w-3/5 scale-y-70" />
        </div>
        <div className="mt-9 flex flex-wrap gap-3">
          <Skeleton className="h-11 w-36 rounded-md" />
          <Skeleton className="h-11 w-40 rounded-md" />
        </div>
        <Skeleton className="mt-14 h-32 w-full max-w-2xl rounded-lg" />
      </div>
    </section>
    <section className="relative border-t border-border">
      <div className={SECTION_CLASSES.CONTAINER}>
        <Skeleton className="h-lh w-full max-w-[16ch] scale-y-75 text-headline-peak" />
        <div className="mt-5 flex max-w-2xl flex-col text-lead">
          <Skeleton className="h-lh w-full scale-y-70" />
          <Skeleton className="h-lh w-2/3 scale-y-70" />
        </div>
        <div className="mt-12 flex flex-col divide-y divide-border border-y border-border md:mt-16">
          {ITEMS.map((item) => (
            <div className="grid gap-x-10 py-6 md:grid-cols-[15rem_1fr] md:py-7" key={item}>
              <Skeleton className="h-lh w-28 scale-y-70 text-title" />
              <div className="mt-2 flex flex-col text-body md:mt-0">
                <Skeleton className="h-lh w-full scale-y-70" />
                <Skeleton className="h-lh w-3/5 scale-y-70" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  </div>
)
