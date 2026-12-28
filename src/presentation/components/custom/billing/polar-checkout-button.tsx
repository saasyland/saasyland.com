import { type ComponentProps, type JSX, type PropsWithChildren, useRef } from "react"

import { type MutationKey, type UseMutationOptions, useIsMutating, useMutation } from "@tanstack/react-query"
import { useLocation } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { openCheckoutOverlay } from "~/src/integrations/polar/polar.checkout-overlay"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import type { Order } from "~/src/modules/order/order.types"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Spinner } from "~/src/presentation/components/shadcn/spinner"

interface PolarCheckoutButtonProps<Variables> extends PropsWithChildren<Pick<ComponentProps<typeof Button>, "className" | "variant">> {
  readonly checkout: Pick<UseMutationOptions<Order["startedCheckout"], Error, Variables>, "mutationFn" | "onError" | "onSuccess"> & {
    readonly mutationKey: MutationKey
  }
  readonly onPaid: (checkoutId: string) => void
  readonly variables: (place: { readonly locale: I18n["locale"]; readonly returnPath: string }) => Variables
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
