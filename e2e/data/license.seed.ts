import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { gunzipSync } from "node:zlib"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import { licensePolarProduct } from "~/src/modules/license/__test__/fixtures/polar-product"
import { bundleObjectKey } from "~/src/modules/license/license.bundles"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"

import { sha256Hex } from "~/src/lib/crypto/hex"

import { accountStatements, userStatement } from "~/e2e/data/auth.seed"
import { TEST_PAID_LESSON } from "~/e2e/data/courses"
import {
  TEST_BUNDLE,
  TEST_CLI_LICENSES,
  TEST_COURSE_LEARNER,
  TEST_COURSE_LICENSE,
  TEST_LICENSE,
  TEST_LICENSED_ACCOUNT,
  TEST_LICENSES,
  TEST_MACHINES_LICENSE,
  TEST_TIER_LICENSES,
  TEST_UNLICENSED_ORDER,
} from "~/e2e/data/licenses"
import { TEST_PRODUCT_IDS } from "~/e2e/data/polar-settings"
import { literal } from "~/e2e/data/seed"
import type { E2e } from "~/e2e/e2e.types"

const PAID_LICENSES = [TEST_LICENSE, TEST_COURSE_LICENSE, TEST_MACHINES_LICENSE] as const

const machinesLessonStatement = (): string => {
  const { id, lessonOpenedAt } = TEST_MACHINES_LICENSE

  return `UPDATE license SET lesson_opened_at = ${Date.parse(lessonOpenedAt)}, opened_lesson_id = ${literal(TEST_PAID_LESSON.id)} WHERE id = ${literal(id)};`
}

const tierProduct = (tier: License["select"]["tier"]) => licensePolarProduct({ id: TEST_PRODUCT_IDS[tier], tier })

const unlicensedOrderStatement = (): string => {
  const { customerId, id, placedAt, tier } = TEST_UNLICENSED_ORDER
  const { id: productId, name, price } = tierProduct(tier)
  const placed = String(Date.parse(placedAt))

  return `INSERT INTO "order" (id, customer_id, product_id, status, currency, total_amount, refunded_amount, description, placed_at, changed_at) VALUES (${literal(id)}, ${literal(customerId)}, ${literal(productId)}, ${literal(POLAR.ORDER_STATUS.PAID)}, ${literal(price.currency.toLowerCase())}, ${price.amount}, 0, ${literal(name)}, ${placed}, ${placed}) ON CONFLICT(id) DO UPDATE SET description = excluded.description;`
}

const paidOrderStatement = ({ order, polarCustomerId, tier, user }: (typeof PAID_LICENSES)[number]): string => {
  const { id: productId, name, price } = tierProduct(tier)
  const placed = String(Date.parse(order.placedAt))

  return `INSERT INTO "order" (id, customer_id, product_id, status, currency, total_amount, refunded_amount, description, placed_at, changed_at, user_id, discount_amount) VALUES (${literal(order.id)}, ${literal(polarCustomerId)}, ${literal(productId)}, ${literal(POLAR.ORDER_STATUS.PAID)}, ${literal(price.currency.toLowerCase())}, ${price.amount}, 0, ${literal(name)}, ${placed}, ${placed}, ${literal(user.id)}, 0) ON CONFLICT(id) DO UPDATE SET description = excluded.description;`
}

export const licenseSeed = async (): Promise<E2e["seed"]> => {
  const bundleKey = bundleObjectKey(TEST_BUNDLE.version)
  const file = join(TEST_BUNDLE.fixture, bundleKey)
  const digest = await sha256Hex(gunzipSync(await readFile(file)).toString())

  return {
    objects: [
      {
        binding: LICENSE.BUNDLE.BINDING,
        file,
        key: bundleKey,
        metadata: { [LICENSE.BUNDLE.METADATA.SHA256]: digest },
        type: LICENSE.BUNDLE.CONTENT_TYPE,
      },
    ],
    statements: [
      ...(await accountStatements([TEST_LICENSED_ACCOUNT, TEST_COURSE_LEARNER])),
      ...[...TEST_CLI_LICENSES, ...TEST_TIER_LICENSES, TEST_MACHINES_LICENSE].map(({ user }) => userStatement(user)),
      ...[...TEST_LICENSES, ...TEST_TIER_LICENSES, TEST_MACHINES_LICENSE].map(
        ({ id, key, polarCustomerId, polarLicenseKeyId, polarOrderId, purchaseCreatedAt, status, tier, user }) =>
          `INSERT INTO license (id, user_id, tier, status, polar_customer_id, polar_order_id, polar_license_key_id, key, purchase_created_at) VALUES (${literal(id)}, ${literal(user.id)}, ${literal(tier)}, ${literal(status)}, ${literal(polarCustomerId)}, ${literal(polarOrderId)}, ${literal(polarLicenseKeyId)}, ${literal(key)}, ${Date.parse(purchaseCreatedAt)}) ON CONFLICT(id) DO UPDATE SET status = excluded.status, polar_license_key_id = excluded.polar_license_key_id, key = excluded.key, purchase_created_at = excluded.purchase_created_at;`,
      ),
      unlicensedOrderStatement(),
      ...PAID_LICENSES.map((paid) => paidOrderStatement(paid)),
      machinesLessonStatement(),
    ],
  }
}
