import type { JSX } from "react"

import { OAUTH_PROVIDERS } from "~/src/data/auth"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const OAuthButtonsPending = (): JSX.Element => (
  <>
    <div className="flex flex-col gap-3">
      {OAUTH_PROVIDERS.map(({ id }) => (
        <Skeleton className="h-11 w-full rounded-md" key={id} />
      ))}
    </div>
    <div className="flex items-center gap-4 text-body-sm">
      <span className="h-px flex-1 bg-border" />
      <Skeleton className="h-lh w-4 scale-y-70" />
      <span className="h-px flex-1 bg-border" />
    </div>
  </>
)
