import { redirectTierSchema } from "~/src/modules/license/license.zod"

interface SignUpIntroOption {
  readonly appliesTo: (redirect: string | undefined) => boolean
  readonly key: string
}

const SIGN_UP_INTROS = [
  {
    appliesTo: (redirect) => redirectTierSchema.safeParse(redirect).success,
    key: "orderSummary",
  },
] as const satisfies readonly SignUpIntroOption[]

export type SignUpIntroKey = (typeof SIGN_UP_INTROS)[number]["key"]

interface SignUpIntro extends SignUpIntroOption {
  readonly key: SignUpIntroKey
}

export const signUpIntroFor = (redirect: string | undefined): SignUpIntro | undefined =>
  SIGN_UP_INTROS.find((intro: SignUpIntro) => intro.appliesTo(redirect))
