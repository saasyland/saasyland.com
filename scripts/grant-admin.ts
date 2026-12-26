import { and, eq } from "drizzle-orm"
import process from "node:process"
import * as zod from "zod"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { emailSchema } from "~/src/integrations/better-auth/auth.zod"
import { d1Database } from "~/src/integrations/cloudflare-d1/d1.database"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { user } from "~/src/modules/user/user.schema"

import { parsedArguments } from "~/src/lib/programs/executables"

const [environment, email] = parsedArguments({
  schema: zod.tuple([zod.enum(ENVIRONMENT), zod.string().trim().toLowerCase().pipe(emailSchema)]),
  usage: "admin:grant:<local|preview|production> <email>",
})

const database = d1Database(environment)
const accountColumns = { banned: user.banned, email: user.email, emailVerified: user.emailVerified, id: user.id, role: user.role }

const findAccount = async () => {
  const [account] = await database.select(accountColumns).from(user).where(eq(user.email, email))

  return account
}

type Account = NonNullable<Awaited<ReturnType<typeof findAccount>>>

const describeAccount = ({ emailVerified, id, role }: Account): string =>
  `${email} (${id}), role ${role}, email ${emailVerified ? "verified" : "not verified"}`

const grantableAccount = (account?: Account): Account => {
  if (account?.banned === true) {
    throw new Error(`${email} is banned. Lift the ban before granting the ${ROLE_CODES.ADMIN} role.`)
  }

  if (account?.emailVerified === true) {
    return account
  }

  if (account) {
    throw new Error(`${email} has not verified its email address. Open the link in the verification email, then run this again.`)
  }

  throw new Error(`No account in ${environment} uses ${email}. Sign up on the site and verify the address first.`)
}

const grantAdmin = async (): Promise<void> => {
  const account = grantableAccount(await findAccount())
  process.stdout.write(`Before: ${describeAccount(account)}\n`)

  const [granted] = await database
    .update(user)
    .set({ role: ROLE_CODES.ADMIN })
    .where(and(eq(user.id, account.id), eq(user.emailVerified, true), eq(user.banned, false)))
    .returning(accountColumns)

  if (granted) {
    process.stdout.write(`After: ${describeAccount(granted)}\n`)

    return
  }

  throw new Error(`The role of ${email} did not change. Check the account and run this again.`)
}

await grantAdmin()
