import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { PostBodyPending } from "~/src/presentation/components/custom/blog/post-body-pending"
import { PostRailPending } from "~/src/presentation/components/custom/blog/post-rail-pending"

const CONTENTS = ["first", "second", "third", "fourth", "fifth", "sixth"] as const

const SHARE_CONTROLS = ["copy", "x", "linkedin", "bluesky", "hackerNews", "reddit", "email", "native"] as const

export const BlogPostPending = (): JSX.Element => (
  <article aria-busy="true" className="relative">
    <div className="mx-auto w-full max-w-site px-6 py-section md:px-10 md:py-28">
      <Skeleton className="h-lh w-24 scale-y-70 text-label" />

      <div className="mt-8 flex max-w-[24ch] flex-col text-display-gate">
        <Skeleton className="h-lh w-full scale-y-75" />
        <Skeleton className="h-lh w-2/3 scale-y-75" />
      </div>
      <div className="mt-6 flex max-w-[46ch] flex-col text-statement">
        <Skeleton className="h-lh w-full scale-y-70" />
        <Skeleton className="h-lh w-full scale-y-70" />
        <Skeleton className="h-lh w-1/2 scale-y-70" />
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-y border-border py-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-1 text-body-sm">
          <span className="size-1.25 shrink-0 rounded-full bg-border" />
          <Skeleton className="h-lh w-52 scale-y-70" />
          <Skeleton className="h-lh w-52 scale-y-70" />
          <Skeleton className="h-lh w-28 scale-y-70" />
          <Skeleton className="h-lh w-20 scale-y-70" />
          <Skeleton className="h-lh w-56 scale-y-70" />
        </div>
        <div className="flex items-center gap-x-3">
          <Skeleton className="h-lh w-12 scale-y-70 text-label" />
          <div className="flex items-center gap-1">
            {SHARE_CONTROLS.map((control) => (
              <Skeleton className="size-8 rounded-md" key={control} />
            ))}
          </div>
        </div>
      </div>

      <Skeleton className="mt-10 aspect-[2.4/1] w-full rounded-lg border border-border" />

      <div className="mt-14 grid gap-x-16 lg:grid-cols-[minmax(0,72ch)_1fr] xl:grid-cols-[13rem_minmax(0,1fr)_15rem] xl:gap-x-12">
        <div className="hidden xl:block">
          <Skeleton className="h-lh w-20 scale-y-70 text-label" />
          <PostRailPending />
        </div>
        <PostBodyPending />
        <div className="hidden lg:block">
          <Skeleton className="h-lh w-20 scale-y-70 text-label" />
          <div className="mt-4 flex flex-col">
            {CONTENTS.map((item) => (
              <div className="border-l border-border py-1.5 pl-4 text-body-sm" key={item}>
                <Skeleton className="h-lh w-3/4 scale-y-70" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  </article>
)
