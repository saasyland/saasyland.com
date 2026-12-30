import type { ComponentProps, JSX, ReactNode } from "react"

import { ButtonContext } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import type { User } from "~/src/modules/user/user.types"

import { suggestEmail } from "~/src/lib/forms/email-suggestion"

import { Button } from "~/src/presentation/components/shadcn/button"

const SUGGESTION_TAGS = {
  suggestion: (chunks: ReactNode) => (
    <Button
      className="inline h-auto rounded-sm p-0 align-baseline text-body-sm font-medium wrap-anywhere whitespace-normal text-foreground"
      variant="link"
    >
      {chunks}
    </Button>
  ),
}

interface EmailSuggestionProps extends Omit<ComponentProps<"output">, "children"> {
  readonly email: User["select"]["email"]
  readonly isShown: boolean
  readonly onAccept: (email: User["select"]["email"]) => void
}

export const EmailSuggestion = ({ className, email, isShown, onAccept, ...props }: Readonly<EmailSuggestionProps>): JSX.Element => {
  const t = useTranslations("auth.form")

  const suggestion = suggestEmail(email)

  const button = {
    onPress: () => {
      onAccept(suggestion)
    },
  }

  return (
    <output className={cn("block text-body-sm text-pretty text-muted-foreground empty:sr-only", className)} {...props}>
      <ButtonContext value={button}>
        {isShown && Boolean(suggestion) && t.rich("emailSuggestion", { ...SUGGESTION_TAGS, email: suggestion })}
      </ButtonContext>
    </output>
  )
}
