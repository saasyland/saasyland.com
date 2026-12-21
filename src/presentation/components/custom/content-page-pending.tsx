import type { JSX, PropsWithChildren } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { SECTION_CLASSES } from "~/src/presentation/components/custom/section-styles"

export const ContentPagePending = ({ children }: PropsWithChildren): JSX.Element => (
  <section aria-busy="true" className="relative">
    <div className={SECTION_CLASSES.CONTAINER}>
      <Skeleton className="h-lh w-full max-w-[14ch] scale-y-75 text-headline-peak" />
      <div className="mt-5 flex max-w-2xl flex-col text-lead">
        <Skeleton className="h-lh w-full scale-y-70" />
        <Skeleton className="h-lh w-3/5 scale-y-70" />
      </div>
      {children}
    </div>
  </section>
)
