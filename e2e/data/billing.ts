import { POLAR } from "~/src/integrations/polar/polar.constants"

export const TEST_BILLING_PRODUCTS = {
  KIT: {
    id: "prod_test-billing-kit",
    name: "Test Billing Kit",
    price: { amount: 4900, currency: POLAR.PRICE.CURRENCY },
    recurringInterval: null,
  },
  PLAN: {
    id: "prod_test-billing-plan",
    name: "Test Billing Plan",
    price: { amount: 1900, currency: POLAR.PRICE.CURRENCY },
    recurringInterval: POLAR.RECURRING_INTERVAL.MONTH,
  },
} as const

export const TEST_BILLING_SHOWN = {
  kitTotal: "$49.00",
  planPrice: "$19.00 a month",
} as const

export const TEST_INVOICE = {
  ISSUED: "issued",
  NO_BILLING_DETAILS: "no-billing-details",
  ON_REQUEST: "on-request",
} as const

export const TEST_INVOICES = [TEST_INVOICE.ISSUED, TEST_INVOICE.NO_BILLING_DETAILS, TEST_INVOICE.ON_REQUEST] as const

export const TEST_BILLING_DETAILS = {
  address: { city: null, country: "DE", line1: null, line2: null, postal_code: null, state: null },
  name: "Test Billing GmbH",
} as const
