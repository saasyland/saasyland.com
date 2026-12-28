import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import type { License } from "~/src/modules/license/license.types"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { user } from "~/src/modules/user/user.schema"

const BUYER_ID = "018f2b9c-0000-7000-8000-000000000003"
const OTHER_ID = "018f2b9c-0000-7000-8000-000000000004"

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))

const holdLicense = ({ key, userId }: Pick<License["insert"], "key" | "userId">) =>
  db.insert(license).values({ id: crypto.randomUUID(), key, polarCustomerId: `cus_${key}`, tier: LICENSE.TIER.CORE, userId })

beforeEach(async () => {
  await db.delete(license)
  await db.delete(user)
  await db.insert(user).values([
    { email: "buyer@example.test", id: BUYER_ID, name: "Buyer" },
    { email: "other@example.test", id: OTHER_ID, name: "Other" },
  ])
  await holdLicense({ key: "SAASY-OTHER", userId: OTHER_ID })
})

describe(getLicense, () => {
  it("returns the account's own licence, not another account's", async () => {
    await holdLicense({ key: "SAASY-1234", userId: BUYER_ID })

    await expect(getLicense(BUYER_ID)).resolves.toMatchObject({ key: "SAASY-1234", userId: BUYER_ID })
  })

  it("returns nothing for an account that has not bought, while another account holds a licence", async () => {
    await expect(getLicense(BUYER_ID)).resolves.toBeUndefined()
  })
})
