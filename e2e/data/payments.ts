import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { TESTING } from "~/src/modules/_core/constants/testing"

export const TEST_REVENUE_CUSTOMER_ID = "cus_test-revenue"

export const TEST_REVENUE_PRODUCT_ID = "prod_test-revenue"

export const TEST_REVENUE_PRODUCT_NAME = "Test revenue product"

export const TEST_REVENUE_ORDERS = [
  {
    currency: TESTING.POLAR_CURRENCY.POUND,
    daysAgo: 1,
    id: "ord_test-revenue-paid",
    refundedAmount: 0,
    status: POLAR.ORDER_STATUS.PAID,
    totalAmount: 12_900,
  },
  {
    currency: TESTING.POLAR_CURRENCY.POUND,
    daysAgo: 2,
    id: "ord_test-revenue-partly-refunded",
    refundedAmount: 3900,
    status: POLAR.ORDER_STATUS.PARTIALLY_REFUNDED,
    totalAmount: 8900,
  },
  {
    currency: TESTING.POLAR_CURRENCY.POUND,
    daysAgo: 2,
    id: "ord_test-revenue-refunded",
    refundedAmount: 4900,
    status: POLAR.ORDER_STATUS.REFUNDED,
    totalAmount: 4900,
  },
  {
    currency: TESTING.POLAR_CURRENCY.POUND,
    daysAgo: 1,
    id: "ord_test-revenue-pending",
    refundedAmount: 0,
    status: POLAR.ORDER_STATUS.PENDING,
    totalAmount: 50_000,
  },
  {
    currency: TESTING.POLAR_CURRENCY.EURO,
    daysAgo: 45,
    id: "ord_test-revenue-older",
    refundedAmount: 0,
    status: POLAR.ORDER_STATUS.PAID,
    totalAmount: 19_900,
  },
] as const

export const TEST_REVENUE = {
  last30Days: { net: "£179.00", orders: "3", refunded: "£88.00" },
  last30DaysEuro: { net: "€0.00", orders: "0" },
  last90DaysEuro: { net: "€199.00", orders: "1" },
} as const

export const TEST_ORDER_BUYER = {
  email: "orders-buyer@example.test",
  id: "test-orders-buyer",
  name: "Test Orders Buyer",
  role: AUTH.ROLE.CUSTOMER,
} as const

export const TEST_ORDER_BUYER_CUSTOMER_ID = "cus_test-orders-buyer"

export const TEST_ORDER_PRODUCTS = {
  STARTER: {
    id: "prod_test-orders-starter",
    name: "Test Orders Starter",
    price: { amount: 14_900, currency: POLAR.PRICE.CURRENCY },
    recurringInterval: null,
  },
  TEAM: {
    id: "prod_test-orders-team",
    name: "Test Orders Team",
    price: { amount: 29_900, currency: POLAR.PRICE.CURRENCY },
    recurringInterval: null,
  },
} as const

export const TEST_ORDER_DISCOUNT = {
  basisPoints: 1000,
  code: "E2E10",
  id: "5d2c8e41-7a3b-4f6c-9e8d-1a2b3c4d5e60",
  name: "Test launch discount",
} as const

export const TEST_ORDER_BILLING = { country: "DE", countryName: "Germany", name: "Test Orders GmbH" } as const

export const TEST_ORDER_OTHER_COUNTRY = { country: "JP", countryName: "Japan" } as const

export const TEST_BUYER_ORDERS = [
  {
    country: TEST_ORDER_BILLING.country,
    currency: POLAR.PRICE.CURRENCY,
    daysAgo: 3,
    discountAmount: 1656,
    discounted: true,
    id: "ord_test-buyer-paid",
    product: TEST_ORDER_PRODUCTS.STARTER,
    refundedAmount: 0,
    status: POLAR.ORDER_STATUS.PAID,
    totalAmount: 14_900,
  },
  {
    country: TEST_ORDER_BILLING.country,
    currency: POLAR.PRICE.CURRENCY,
    daysAgo: 6,
    discountAmount: 0,
    discounted: false,
    id: "ord_test-buyer-refunded",
    product: TEST_ORDER_PRODUCTS.TEAM,
    refundedAmount: 29_900,
    status: POLAR.ORDER_STATUS.REFUNDED,
    totalAmount: 29_900,
  },
  {
    country: TEST_ORDER_OTHER_COUNTRY.country,
    currency: "jpy",
    daysAgo: 40,
    discountAmount: 0,
    discounted: false,
    id: "ord_test-buyer-partly-refunded",
    product: TEST_ORDER_PRODUCTS.TEAM,
    refundedAmount: 5000,
    status: POLAR.ORDER_STATUS.PARTIALLY_REFUNDED,
    totalAmount: 30_000,
  },
] as const

export const TEST_ORDER_DISPUTE = {
  daysAgo: 1,
  orderId: "ord_test-buyer-paid",
  reason: "product_not_received",
  status: POLAR.DISPUTE.STATUS.LOST,
} as const

export const TEST_BUYER_SHOWN = {
  discount: "Test launch discount (E2E10)",
  discountAmount: "$16.56",
  paidOrderTotal: "$149.00",
  revenue: ["¥25,000", "$149.00"],
} as const
