import { makeSignature } from "better-auth/crypto"
import { drizzle } from "drizzle-orm/d1"

import { MILLISECONDS_PER_DAY } from "~/src/modules/_core/constants/time"
import { SESSION_COOKIE_NAMES } from "~/src/modules/session/session.constants"
import { session } from "~/src/modules/session/session.schema"
import { user } from "~/src/modules/user/user.schema"

import { TEST_ADMIN } from "~/e2e/data/accounts"

export const administratorCookie = async ({ AUTH_SECRET, DB }: Pick<Cloudflare.Env, "AUTH_SECRET" | "DB">): Promise<string> => {
  const database = drizzle(DB)
  const token = crypto.randomUUID()
  const expiresAt = new Date(Date.now() + MILLISECONDS_PER_DAY)

  await database.batch([
    database.insert(user).values({ ...TEST_ADMIN, emailVerified: true, twoFactorEnabled: true }),
    database.insert(session).values({ expiresAt, id: TEST_ADMIN.id, token, userId: TEST_ADMIN.id }),
  ])

  const value = encodeURIComponent(`${token}.${await makeSignature(token, AUTH_SECRET)}`)

  return SESSION_COOKIE_NAMES.map((name) => `${name}=${value}`).join("; ")
}
