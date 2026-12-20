import type { ComponentProps, JSX, ReactNode } from "react"

import { useTranslations } from "use-intl/react"

import { COURSE_ACCESS_GRANTS } from "~/src/modules/lesson/lesson.access"
import { LESSON_ACCESS } from "~/src/modules/lesson/lesson.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

import { cn } from "~/src/lib/cn"

import { SignInLink } from "~/src/presentation/components/custom/courses/sign-in-link"

const SIGN_IN_TAGS = {
  link: (chunks: ReactNode) => <SignInLink>{chunks}</SignInLink>,
}

interface SignInInsteadProps extends Pick<ComponentProps<"p">, "className"> {
  readonly access: Lesson["select"]["access"]
}

export const SignInInstead = ({ access, className }: SignInInsteadProps): JSX.Element => {
  const t = useTranslations()

  if (access === LESSON_ACCESS.ACCOUNT) {
    return (
      <p className={cn("text-body-sm text-muted-foreground", className)}>
        {t.rich("pages.courses.lesson.locked.account.signIn", SIGN_IN_TAGS)}
      </p>
    )
  }

  return (
    <>
      {COURSE_ACCESS_GRANTS.map(({ key, offer }) => (
        <p className={cn("text-body-sm text-muted-foreground", className)} key={key}>
          {t.rich("pages.courses.lesson.locked.paid.signIn", { ...SIGN_IN_TAGS, offer: t(offer) })}
        </p>
      ))}
    </>
  )
}
