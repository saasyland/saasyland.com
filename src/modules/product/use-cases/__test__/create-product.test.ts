import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signInAs, signOut } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { PRODUCT_STATUS, PRODUCT_TYPE } from "~/src/modules/product/product.constants"
import { product } from "~/src/modules/product/product.schema"
import { createProductMutation } from "~/src/modules/product/use-cases/create-product"

const VARIABLES = { name: "Pro", priceCents: 19_900, type: PRODUCT_TYPE.SUBSCRIPTION }

beforeEach(async () => {
  await db.delete(product)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("create-product", () => {
  it("stores the product an admin creates, with the table's defaults", async () => {
    signInAs({ role: ROLE_CODES.ADMIN })

    const created = await executeMutation({ options: createProductMutation, variables: VARIABLES })

    expect(created).toMatchObject({
      ...VARIABLES,
      billingCycle: null,
      currency: DEFAULT_CURRENCY_CODE,
      description: "",
      status: PRODUCT_STATUS.DRAFT,
    })
    await expect(db.select().from(product)).resolves.toStrictEqual([created])
  })

  it("refuses a customer and stores nothing", async () => {
    signInAs({ role: ROLE_CODES.CUSTOMER })

    await expect(executeMutation({ options: createProductMutation, variables: VARIABLES })).rejects.toThrow(ERROR_CODES.FORBIDDEN)
    await expect(db.select().from(product)).resolves.toStrictEqual([])
  })

  it("refuses a signed-out caller", async () => {
    signOut()

    await expect(executeMutation({ options: createProductMutation, variables: VARIABLES })).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  })
})
