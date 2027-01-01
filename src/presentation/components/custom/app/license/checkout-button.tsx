import type { JSX, PropsWithChildren } from "react"

import { useQueryClient } from "@tanstack/react-query"
import { useRouter, useSearch } from "@tanstack/react-router"

import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { startCheckoutMutation } from "~/src/modules/license/use-cases/start-checkout"

import { PolarCheckoutButton } from "~/src/presentation/components/custom/billing/polar-checkout-button"

import { ROUTES } from "~/src/routes"

interface CheckoutButtonProps {
  readonly featured: boolean
  readonly tier: License["select"]["tier"]
}

export const CheckoutButton = ({ children, featured, tier }: PropsWithChildren<CheckoutButtonProps>): JSX.Element => {
  const queryClient = useQueryClient()
  const router = useRouter()

  const { redirect } = useSearch({ strict: false })

  return (
    <PolarCheckoutButton
      checkout={{
        ...startCheckoutMutation,
        onError: () => queryClient.invalidateQueries({ queryKey: LICENSE.QUERY_KEYS.ALL }),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: LICENSE.QUERY_KEYS.ALL, refetchType: "none" }),
      }}
      className="h-11 w-full px-5 text-body-sm font-semibold"
      onPaid={(checkoutId) => {
        void router.navigate({ search: { checkoutId, redirect, tier }, to: ROUTES.APP.INDEX })
      }}
      variables={(place) => ({ ...place, redirect, tier })}
      variant={featured ? "default" : "outline"}
    >
      {children}
    </PolarCheckoutButton>
  )
}
