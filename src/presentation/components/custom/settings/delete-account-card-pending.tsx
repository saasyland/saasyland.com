import type { JSX } from "react"

import { Card, CardContent, CardFooter, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const DeleteAccountCardPending = (): JSX.Element => (
  <Card>
    <CardHeader className="border-b">
      <Skeleton className="h-lh w-28 scale-y-70 text-base leading-snug" />
      <Skeleton className="h-lh w-80 max-w-full scale-y-70 text-sm" />
    </CardHeader>
    <CardContent className="flex flex-col gap-2 pb-(--card-spacing) text-sm">
      <Skeleton className="h-lh w-full scale-y-70" />
      <Skeleton className="h-lh w-2/3 scale-y-70" />
    </CardContent>
    <CardFooter className="justify-end">
      <Skeleton className="h-7 w-32 rounded-md" />
    </CardFooter>
  </Card>
)
