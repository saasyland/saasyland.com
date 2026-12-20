import type { JSX } from "react"

import { TWO_FACTOR_CODE_LENGTH } from "~/src/integrations/better-auth/auth.constants"

import { createOtpSlotIndices } from "~/src/modules/two-factor/two-factor.utils"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { AuthTitlePending } from "~/src/presentation/components/custom/auth/auth-title-pending"

export const TwoFactorPending = (): JSX.Element => (
  <div aria-busy="true" className="flex flex-col">
    <AuthTitlePending />
    <div className="mt-3 flex flex-col text-body">
      <Skeleton className="h-lh w-full scale-y-70" />
      <Skeleton className="h-lh w-1/3 scale-y-70" />
    </div>
    <div className="mt-10 flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-lh w-36 scale-y-70 text-body-sm" />
        <div className="flex w-fit overflow-hidden rounded-md">
          {createOtpSlotIndices(TWO_FACTOR_CODE_LENGTH).map((index) => (
            <Skeleton className="size-12 rounded-none border-r border-background last:border-r-0" key={index} />
          ))}
        </div>
      </div>
      <Skeleton className="h-11 w-full rounded-md" />
      <Skeleton className="h-11 w-full rounded-md" />
    </div>
  </div>
)
