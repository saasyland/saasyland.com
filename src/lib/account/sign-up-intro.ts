import { ACCOUNT } from "~/src/modules/account/account.constants"
import type { Account } from "~/src/modules/account/account.types"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"

interface SignUpIntro {
  readonly appliesTo: (redirect: string) => boolean
  readonly key: Account["signUpIntro"]
}

const SIGN_UP_INTROS: readonly SignUpIntro[] = [
  {
    appliesTo: (redirect) => licenseZodSchemas.redirectTier.safeParse(redirect).success,
    key: ACCOUNT.SIGN_UP_INTRO.ORDER_SUMMARY,
  },
]

export const signUpIntroFor = (redirect = ""): SignUpIntro | undefined => SIGN_UP_INTROS.find(({ appliesTo }) => appliesTo(redirect))
