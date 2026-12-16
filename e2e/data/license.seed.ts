import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { gunzipSync } from "node:zlib"

import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { POLAR_ORDER_STATUS } from "~/src/integrations/polar/polar.constants"
import { sha256Hex } from "~/src/lib/hex"

import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { bundleObjectKey } from "~/src/modules/license/license.bundles"
import { BUNDLE_BINDING, BUNDLE_CONTENT_TYPE, BUNDLE_METADATA } from "~/src/modules/license/license.constants"
import { accountStatements, userStatement } from "~/e2e/data/auth.seed"
import { TEST_LESSONS } from "~/e2e/data/courses"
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
import { type TestSeed, literal } from "~/e2e/data/seed"

const [, , paidLesson] = TEST_LESSONS

const PAID_LICENSES = [TEST_LICENSE, TEST_COURSE_LICENSE, TEST_MACHINES_LICENSE] as const

const machinesLessonStatement = (): string => {
  const { id, lessonOpenedAt } = TEST_MACHINES_LICENSE

  return `UPDATE license SET lesson_opened_at = ${String(Date.parse(lessonOpenedAt))}, opened_lesson_id = ${literal(paidLesson.id)} WHERE id = ${literal(id)};`
}

const unlicensedOrderStatement = (): string => {
  const { customerId, id, placedAt, tier } = TEST_UNLICENSED_ORDER
  const placed = String(Date.parse(placedAt))
  const total = String(toMinorUnits(LICENSE_TEST_PRICES[tier], DEFAULT_CURRENCY_CODE))

  return `INSERT INTO "order" (id, customer_id, product_id, status, currency, total_amount, refunded_amount, description, placed_at, changed_at) VALUES (${literal(id)}, ${literal(customerId)}, ${literal(TEST_PRODUCT_IDS[tier])}, ${literal(POLAR_ORDER_STATUS.PAID)}, ${literal(DEFAULT_CURRENCY_CODE.toLowerCase())}, ${total}, 0, ${literal(tier)}, ${placed}, ${placed}) ON CONFLICT(id) DO NOTHING;`
}

const paidOrderStatement = ({ order, polarCustomerId, tier, user }: (typeof PAID_LICENSES)[number]): string => {
  const placed = String(Date.parse(order.placedAt))
  const total = String(toMinorUnits(LICENSE_TEST_PRICES[tier], DEFAULT_CURRENCY_CODE))

  return `INSERT INTO "order" (id, customer_id, product_id, status, currency, total_amount, refunded_amount, description, placed_at, changed_at, user_id, discount_amount) VALUES (${literal(order.id)}, ${literal(polarCustomerId)}, ${literal(TEST_PRODUCT_IDS[tier])}, ${literal(POLAR_ORDER_STATUS.PAID)}, ${literal(DEFAULT_CURRENCY_CODE.toLowerCase())}, ${total}, 0, ${literal(tier)}, ${placed}, ${placed}, ${literal(user.id)}, 0) ON CONFLICT(id) DO NOTHING;`
}

export const licenseSeed = async (): Promise<TestSeed> => {
  const bundleKey = bundleObjectKey(TEST_BUNDLE.version)
  const file = join(TEST_BUNDLE.fixture, bundleKey)
  const digest = await sha256Hex(gunzipSync(await readFile(file)).toString())

  return {
    objects: [
      { binding: BUNDLE_BINDING, file, key: bundleKey, metadata: { [BUNDLE_METADATA.SHA256]: digest }, type: BUNDLE_CONTENT_TYPE },
    ],
    statements: [
      ...(await accountStatements([TEST_LICENSED_ACCOUNT, TEST_COURSE_LEARNER])),
      ...[...TEST_CLI_LICENSES, ...TEST_TIER_LICENSES, TEST_MACHINES_LICENSE].map(({ user }) => userStatement(user)),
      ...[...TEST_LICENSES, ...TEST_TIER_LICENSES, TEST_MACHINES_LICENSE].map(
        ({ id, key, polarCustomerId, polarLicenseKeyId, polarOrderId, purchaseCreatedAt, status, tier, user }) =>
          `INSERT INTO license (id, user_id, tier, status, polar_customer_id, polar_order_id, polar_license_key_id, key, purchase_created_at) VALUES (${literal(id)}, ${literal(user.id)}, ${literal(tier)}, ${literal(status)}, ${literal(polarCustomerId)}, ${literal(polarOrderId)}, ${literal(polarLicenseKeyId)}, ${literal(key)}, ${String(Date.parse(purchaseCreatedAt))}) ON CONFLICT(id) DO UPDATE SET status = excluded.status, polar_license_key_id = excluded.polar_license_key_id, key = excluded.key, purchase_created_at = excluded.purchase_created_at;`,
      ),
      unlicensedOrderStatement(),
      ...PAID_LICENSES.map(paidOrderStatement),
      machinesLessonStatement(),
    ],
  }
}
