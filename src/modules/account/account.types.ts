import type * as zod from "zod"

import type { ACCOUNT } from "~/src/modules/account/account.constants"
import type { account } from "~/src/modules/account/account.schema"
import type { accountZodSchemas } from "~/src/modules/account/account.zod"
import type { listAccounts } from "~/src/modules/account/use-cases/list-accounts"

export interface Account {
  select: typeof account.$inferSelect
  insert: typeof account.$inferInsert
  linked: Awaited<ReturnType<typeof listAccounts>>[number]
  signUpIntro: (typeof ACCOUNT.SIGN_UP_INTRO)[keyof typeof ACCOUNT.SIGN_UP_INTRO]
  changeEmail: zod.input<typeof accountZodSchemas.changeEmail>
  changeEmailForm: zod.input<typeof accountZodSchemas.changeEmailForm>
  changeName: zod.input<typeof accountZodSchemas.changeName>
  changePassword: zod.input<typeof accountZodSchemas.changePassword>
  passwordInput: zod.input<typeof accountZodSchemas.passwordInput>
  setPassword: zod.input<typeof accountZodSchemas.setPassword>
  signInWithPassword: zod.input<typeof accountZodSchemas.signInWithPassword>
  signUpWithPassword: zod.input<typeof accountZodSchemas.signUpWithPassword>
  unlinkAccount: zod.input<typeof accountZodSchemas.unlinkAccount>
}
