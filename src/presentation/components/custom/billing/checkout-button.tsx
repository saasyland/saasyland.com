import { type ComponentProps, type JSX, type PropsWithChildren, useRef } from "react"

import { type MutationKey, type UseMutationOptions, useIsMutating, useMutation } from "@tanstack/react-query"
import { useLocation } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { startedCheckoutSchema } from "~/src/modules/order/order.zod"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { openCheckoutOverlay } from "~/src/lib/checkout-overlay"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Spinner } from "~/src/presentation/components/shadcn/spinner"

interface CheckoutPlace {
  readonly locale: SupportedLocale
  readonly returnPath: string
}

interface CheckoutMutation<Answer, Variables> extends Pick<
  UseMutationOptions<Answer, Error, Variables>,
  "mutationFn" | "onError" | "onSuccess"
> {
  readonly mutationKey: MutationKey
}

interface PolarCheckoutButtonProps<Answer, Variables> extends PropsWithChildren<
  Pick<ComponentProps<typeof Button>, "className" | "variant">
> {
  readonly checkout: CheckoutMutation<Answer, Variables>
  readonly onPaid: (checkoutId: string) => void
  readonly variables: (place: CheckoutPlace) => Variables
}

export const PolarCheckoutButton = <Answer, Variables>({
  checkout,
  children,
  onPaid,
  variables,
  ...look
}: PolarCheckoutButtonProps<Answer, Variables>): JSX.Element => {
  const t = useTranslations("components.custom.checkout-button")
  const errorMessage = useErrorMessage()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const returnPath = useLocation({ select: (location) => location.publicHref })
  const isStarting = useIsMutating({ mutationKey: checkout.mutationKey }) > 0

  const { isPending, mutate } = useMutation({
    ...checkout,

    onSettled: async (answer, error) => {
      if (error) {
        toast.error(errorMessage(error))
      }

      const started = startedCheckoutSchema.safeParse(answer)
      if (!started.success) {
        return
      }

      const { checkoutId, url } = started.data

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
