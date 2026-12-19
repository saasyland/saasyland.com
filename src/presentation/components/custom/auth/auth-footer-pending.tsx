import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const AuthFooterPending = (): JSX.Element => <Skeleton className="mt-10 h-lh w-3/5 scale-y-70 text-body-sm" />
