import type { JSX } from "react"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { BlogLabelPending } from "~/src/presentation/components/custom/blog/blog-label-pending"
import { PostRowsPending } from "~/src/presentation/components/custom/blog/post-rows-pending"

const AUTHOR_PROFILES = Object.values(BLOG.AUTHOR_PROFILE)

export const AuthorPending = (): JSX.Element => (
  <section aria-busy="true" className="relative">
    <div className="mx-auto w-full max-w-site px-6 py-section md:px-10 md:py-28">
      <Skeleton className="h-lh w-24 scale-y-70 text-label" />

      <div className="mt-10 flex flex-col gap-8 md:flex-row md:items-start md:gap-12">
        <Skeleton className="size-28 shrink-0 rounded-full md:size-36" />
        <div className="flex min-w-0 flex-1 flex-col">
          <BlogLabelPending />
          <Skeleton className="mt-3 h-lh w-full max-w-[14ch] scale-y-75 text-display-gate" />
          <Skeleton className="mt-4 h-lh w-full max-w-[36ch] scale-y-70 text-statement" />
          <div className="mt-5 flex max-w-[62ch] flex-col text-lead">
            <Skeleton className="h-lh w-full scale-y-70" />
            <Skeleton className="h-lh w-full scale-y-70" />
            <Skeleton className="h-lh w-2/5 scale-y-70" />
          </div>
          <div className="mt-6 flex h-7 items-center gap-3">
            {AUTHOR_PROFILES.map((profile) => (
              <Skeleton className="size-4 rounded-sm" key={profile} />
            ))}
          </div>
        </div>
      </div>

      <div className="mt-20 border-t border-border pt-16 md:mt-28 md:pt-20">
        <div className="flex items-baseline justify-between gap-6">
          <Skeleton className="h-lh w-64 max-w-full scale-y-75 text-headline-support" />
          <Skeleton className="h-lh w-16 scale-y-70 text-spec" />
        </div>
        <PostRowsPending className="mt-10" />
      </div>
    </div>
  </section>
)
