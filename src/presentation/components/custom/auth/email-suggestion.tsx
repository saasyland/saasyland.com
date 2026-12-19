import type { ComponentProps, JSX, ReactNode } from "react"

import { useTranslations } from "use-intl/react"

import { cn } from "~/src/lib/cn"
import { suggestEmail } from "~/src/lib/email-suggestion"

import { Button } from "~/src/presentation/components/shadcn/button"

type EmailSuggestionProps = Omit<ComponentProps<"output">, "children"> & {
  readonly email: string
  readonly isShown: boolean
  readonly onAccept: (email: string) => void
}

export const EmailSuggestion = ({ className, email, isShown, onAccept, ...props }: Readonly<EmailSuggestionProps>): JSX.Element => {
  const t = useTranslations("auth.form")

  const suggestion = suggestEmail(email)

  return (
    <output className={cn("block text-body-sm text-pretty text-muted-foreground empty:sr-only", className)} {...props}>
      {isShown &&
        suggestion !== undefined &&
        t.rich("emailSuggestion", {
          email: suggestion,

          suggestion: (chunks: ReactNode) => (
            <Button
              className="inline h-auto rounded-sm p-0 align-baseline text-body-sm font-medium wrap-anywhere whitespace-normal text-foreground"
              onPress={() => {
                onAccept(suggestion)
              }}
              variant="link"
            >
              {chunks}
            </Button>
          ),
        })}
    </output>
  )
}
