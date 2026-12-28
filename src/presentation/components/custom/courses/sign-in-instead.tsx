import type { ComponentProps, JSX, ReactNode } from "react"

import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { useCourseAccessNames } from "~/src/hooks/courses/use-course-access-names"

import { SignInLink } from "~/src/presentation/components/custom/courses/sign-in-link"

const SIGN_IN_TAGS = {
  link: (chunks: ReactNode) => <SignInLink>{chunks}</SignInLink>,
}

export const SignInInstead = ({ className }: Pick<ComponentProps<"p">, "className">): JSX.Element => {
  const t = useTranslations("pages.courses.lesson.locked.paid")

  const { offer } = useCourseAccessNames()

  return <p className={cn("text-body-sm text-muted-foreground", className)}>{t.rich("signIn", { ...SIGN_IN_TAGS, offer })}</p>
}
