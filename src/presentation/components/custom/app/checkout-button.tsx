import type { JSX, PropsWithChildren } from "react"

import { useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { LICENSE_QUERY_KEYS, type LicenseTier } from "~/src/modules/license/license.constants"
import { startCheckoutMutation } from "~/src/modules/license/use-cases/start-checkout"

import { useAuthRedirect } from "~/src/hooks/use-auth-redirect"

import { PolarCheckoutButton } from "~/src/presentation/components/custom/billing/checkout-button"

import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

interface CheckoutButtonProps {
  readonly featured: boolean
  readonly tier: LicenseTier
}

export const CheckoutButton = ({ children, featured, tier }: PropsWithChildren<CheckoutButtonProps>): JSX.Element => {
  const t = useTranslations("pages.license.buy")
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const { redirect } = useAuthRedirect()

  const refreshLicense = () => queryClient.invalidateQueries({ queryKey: LICENSE_QUERY_KEYS.ALL })

  return (
    <PolarCheckoutButton
      checkout={{
        ...startCheckoutMutation,
        onError: refreshLicense,

        onSuccess: async (checkout) => {
          await refreshLicense()
          if ("alreadyActive" in checkout) {
            toast.error(t("alreadyActive", { email: CONTACT_EMAIL }))
          }
        },
      }}
      className="h-11 w-full px-5 text-body-sm font-semibold"
      onPaid={(checkoutId) => {
        void navigate({ search: { checkoutId, redirect, tier }, to: ROUTES.APP.INDEX })
      }}
      variables={(place) => ({ ...place, redirect, tier })}
      variant={featured ? "default" : "outline"}
    >
      {children}
    </PolarCheckoutButton>
  )
}
