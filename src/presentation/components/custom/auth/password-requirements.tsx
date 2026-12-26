import type { ComponentProps, JSX } from "react"

import { Check, Minus } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { PASSWORD_MIN_LENGTH } from "~/src/integrations/better-auth/auth.constants"
import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

interface PasswordRequirementsProps extends Omit<ComponentProps<"div">, "children"> {
  readonly password: string
}

export const PasswordRequirements = ({ className, password, ...props }: Readonly<PasswordRequirementsProps>): JSX.Element => {
  const t = useTranslations("auth.validations")

  const isLongEnough = password.length >= PASSWORD_MIN_LENGTH

  return (
    <div className={cn("flex flex-col gap-2", className)} {...props}>
      <ul aria-label={t("requirementsListLabel")} className="flex list-none flex-col gap-2">
        <li className="flex items-start gap-2.5">
          <span
            aria-hidden
            className={cn(
              "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-sm border transition-colors duration-200 ease-exp",
              {
                "border-foreground bg-foreground text-background": isLongEnough,
                "border-muted-foreground text-muted-foreground": !isLongEnough,
              },
            )}
          >
            {isLongEnough ? <Check className="size-3" strokeWidth={2} /> : <Minus className="size-3" strokeWidth={2} />}
          </span>
          <span className="text-body-sm text-foreground">{t("atLeastMinCharactersLong", { min: PASSWORD_MIN_LENGTH })}</span>
          <span className="sr-only">{isLongEnough ? t("requirementMet") : t("requirementNotMet")}</span>
        </li>
      </ul>
      <p className="text-body-sm text-pretty text-muted-foreground">{t("breachCheck")}</p>
    </div>
  )
}
