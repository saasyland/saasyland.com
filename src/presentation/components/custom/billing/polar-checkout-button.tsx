import { type ComponentProps, type JSX, type PropsWithChildren, useRef } from "react"

import { type MutationKey, type UseMutationOptions, useIsMutating, useMutation } from "@tanstack/react-query"
import { useLocation } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { openCheckoutOverlay } from "~/src/integrations/polar/polar.checkout-overlay"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import type { StartedCheckout } from "~/src/modules/order/order.checkout"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Spinner } from "~/src/presentation/components/shadcn/spinner"

interface CheckoutPlace {
  readonly locale: SupportedLocale
  readonly returnPath: string
}

interface CheckoutMutation<Variables> extends Pick<
  UseMutationOptions<StartedCheckout, Error, Variables>,
  "mutationFn" | "onError" | "onSuccess"
> {
  readonly mutationKey: MutationKey
}

interface PolarCheckoutButtonProps<Variables> extends PropsWithChildren<Pick<ComponentProps<typeof Button>, "className" | "variant">> {
  readonly checkout: CheckoutMutation<Variables>
  readonly onPaid: (checkoutId: string) => void
  readonly variables: (place: CheckoutPlace) => Variables
}

export const PolarCheckoutButton = <Variables,>({
  checkout,
  children,
  onPaid,
  variables,
  ...look
}: PolarCheckoutButtonProps<Variables>): JSX.Element => {
  const t = useTranslations("components.custom.checkout-button")
  const errorMessage = useErrorMessage()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const returnPath = useLocation({ select: (location) => location.publicHref })
  const isStarting = useIsMutating({ mutationKey: checkout.mutationKey }) > 0

  const { isPending, mutate } = useMutation({
    ...checkout,

    onSettled: async (started, error) => {
      if (error) {
        toast.error(errorMessage(error))
      }

      if (started) {
        const { checkoutId, url } = started

        await openCheckoutOverlay({
          onClose: () => {
            buttonRef.current?.focus()
          },

          onPaid: () => {
            onPaid(checkoutId)
          },

          onUnavailable: () => {
            globalThis.location.href = url
          },

          title: t("overlay"),
          url,
        })
      }
    },
  })

  return (
    <Button
      {...look}
      isDisabled={isStarting && !isPending}
      isPending={isPending}
      onPress={() => {
        mutate(variables({ locale: getCurrentLocale(), returnPath }))
      }}
      ref={buttonRef}
    >
      {isPending && <Spinner />}
      {isPending ? t("pending") : children}
    </Button>
  )
}
