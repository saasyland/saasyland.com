import { PLATFORM } from "@saasyland/stack/api"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"

const PARALLEL_WORKERS = 8
const UUID_NODE_DIGITS = 12

export const TEST_LICENSED_ACCOUNT = {
  email: "licensed@example.test",
  id: "test-licensed",
  name: "Test Licensee",
  role: AUTH.ROLE.CUSTOMER,
} as const

export const TEST_PURCHASE_CREATED_AT = "2025-01-01T09:00:00.000Z"

const LICENSED_ORDER = { id: "ord_test-licensed", placedAt: TEST_PURCHASE_CREATED_AT } as const

export const TEST_LICENSE = {
  activation: {
    createdAt: "2025-01-01T12:00:00.000Z",
    id: "3f8e2a91-6c4d-4b7e-a2f5-9d1c8e7b6a40",
    label: "Development laptop",
    platform: PLATFORM.MACOS,
  },
  id: "test-license",
  key: "SAASY-TEST-0000-0001",
  order: LICENSED_ORDER,
  polarCustomerId: "cus_test-licensed",
  polarLicenseKeyId: "lk_test-licensed",
  polarOrderId: LICENSED_ORDER.id,
  purchaseCreatedAt: TEST_PURCHASE_CREATED_AT,
  status: LICENSE.STATUS.ACTIVE,
  tier: LICENSE.TIER.CORE,
  user: TEST_LICENSED_ACCOUNT,
} as const

export const TEST_COURSE_LEARNER = {
  email: "learner@example.test",
  id: "test-learner",
  name: "Test Learner",
  role: AUTH.ROLE.CUSTOMER,
} as const

const LEARNER_ORDER = { id: "ord_test-learner", placedAt: TEST_PURCHASE_CREATED_AT } as const

export const TEST_COURSE_LICENSE = {
  ...TEST_LICENSE,
  activation: { ...TEST_LICENSE.activation, id: "6a2d1f80-9b3c-4e5f-8a7b-1c2d3e4f5a60" },
  id: "test-course-license",
  key: "SAASY-TEST-0000-0002",
  order: LEARNER_ORDER,
  polarCustomerId: "cus_test-learner",
  polarLicenseKeyId: "lk_test-learner",
  polarOrderId: LEARNER_ORDER.id,
  tier: LICENSE.TIER.COMPLETE,
  user: TEST_COURSE_LEARNER,
} as const

const cliTestLicense = (parallelIndex: number) => {
  const id = `test-cli-${parallelIndex}`

  return {
    activation: { ...TEST_LICENSE.activation, id: `00000000-0000-4000-8000-${String(parallelIndex).padStart(UUID_NODE_DIGITS, "0")}` },
    id: `${id}-license`,
    key: `SAASY-TEST-CLI-${parallelIndex}`,
    polarCustomerId: `cus_${id}`,
    polarLicenseKeyId: `lk_${id}`,
    polarOrderId: `ord_${id}`,
    purchaseCreatedAt: TEST_PURCHASE_CREATED_AT,
    status: LICENSE.STATUS.ACTIVE,
    tier: LICENSE.TIER.CORE,
    user: { email: `${id}@example.test`, id, name: `Test CLI Licensee ${parallelIndex}`, role: AUTH.ROLE.CUSTOMER },
  } as const
}

export const TEST_CLI_LICENSES = Array.from({ length: PARALLEL_WORKERS }, (_, parallelIndex) => cliTestLicense(parallelIndex))

export const TEST_LICENSES = [TEST_LICENSE, TEST_COURSE_LICENSE, ...TEST_CLI_LICENSES]

const MACHINES_ORDER = { id: "ord_test-machines", placedAt: "2025-11-01T09:00:00.000Z" } as const

export const TEST_MACHINES_LICENSE = {
  activations: [
    { createdAt: "2025-11-01T10:00:00.000Z", id: "7c1e4b2a-3d5f-4a6b-8c9d-0e1f2a3b4c50", label: "Studio Mac", platform: PLATFORM.MACOS },
    {
      createdAt: "2025-11-05T10:00:00.000Z",
      id: "7c1e4b2a-3d5f-4a6b-8c9d-0e1f2a3b4c51",
      label: "Release runner",
      platform: PLATFORM.LINUX,
    },
  ],
  id: "test-machines-license",
  key: "SAASY-TEST-MACHINES",
  lessonOpenedAt: "2025-11-02T10:00:00.000Z",
  order: MACHINES_ORDER,
  polarCustomerId: "cus_test-machines",
  polarLicenseKeyId: "lk_test-machines",
  polarOrderId: MACHINES_ORDER.id,
  purchaseCreatedAt: MACHINES_ORDER.placedAt,
  status: LICENSE.STATUS.ACTIVE,
  tier: LICENSE.TIER.COMPLETE,
  user: { email: "machines@example.test", id: "test-machines", name: "Test Machines Licensee", role: AUTH.ROLE.CUSTOMER },
} as const

const tierTestLicense = ({ status, tier }: { readonly status: License["select"]["status"]; readonly tier: License["select"]["tier"] }) => {
  const id = `test-${tier}-${status}`

  return {
    id: `${id}-license`,
    key: `SAASY-TEST-${tier.toUpperCase()}-${status.toUpperCase()}`,
    polarCustomerId: `cus_${id}`,
    polarLicenseKeyId: `lk_${id}`,
    polarOrderId: `ord_${id}`,
    purchaseCreatedAt: TEST_PURCHASE_CREATED_AT,
    status,
    tier,
    user: { email: `${id}@example.test`, id, name: `Test ${tier} ${status} licensee`, role: AUTH.ROLE.CUSTOMER },
  } as const
}

export const TEST_TIER_LICENSES = [
  tierTestLicense({ status: LICENSE.STATUS.ACTIVE, tier: LICENSE.TIER.AGENCY }),
  tierTestLicense({ status: LICENSE.STATUS.REFUNDED, tier: LICENSE.TIER.AGENCY }),
  tierTestLicense({ status: LICENSE.STATUS.REVOKED, tier: LICENSE.TIER.AGENCY }),
  tierTestLicense({ status: LICENSE.STATUS.REFUNDED, tier: LICENSE.TIER.COMPLETE }),
  tierTestLicense({ status: LICENSE.STATUS.REVOKED, tier: LICENSE.TIER.CORE }),
] as const

export const TEST_UNLICENSED_ORDER = {
  customerId: "cus_test-unlicensed",
  id: "ord_test-unlicensed",
  placedAt: "2025-11-16T09:30:00.000Z",
  tier: LICENSE.TIER.AGENCY,
} as const

export const TEST_CHECKOUT_ID = "4b1f1a63-6d4e-4c3f-9d8e-2f6a0b7c9d10"

export const TEST_BUNDLE = {
  fixture: "e2e/fixtures/bundle",
  version: "0.1.0",
} as const
