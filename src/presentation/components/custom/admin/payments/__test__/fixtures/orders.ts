import { POLAR } from "~/src/integrations/polar/polar.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { POLAR_AMOUNTS } from "~/src/modules/order/__test__/fixtures/polar-amounts"
import type { Order } from "~/src/modules/order/order.types"

import { adminUser } from "~/src/presentation/components/custom/admin/__test__/fixtures/auth"
import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixtures/date"

const BUYER = adminUser()

export const adminOrderRow = (overrides: Partial<Order["listRow"]> = {}): Order["listRow"] => ({
  billingCountry: "DE",
  customerId: "cus_ada",
  description: "Complete",
  discount: undefined,
  id: "ord_complete",
  placedAt: fixtureDate,
  refunded: { amount: 0, currency: DEFAULT_CURRENCY.CODE },
  status: POLAR.ORDER_STATUS.PAID,
  total: { amount: 199, currency: DEFAULT_CURRENCY.CODE },
  user: { email: BUYER.email, id: BUYER.id, name: BUYER.name },
  ...overrides,
})

export const adminCustomerRow = (overrides: Partial<Order["customerRow"]> = {}): Order["customerRow"] => ({
  customerId: "cus_ada",
  id: "cus_ada",
  lastOrderAt: fixtureDate,
  orders: 2,
  revenue: [
    { amount: 519.2, currency: TESTING.CURRENCY.EURO },
    { amount: 199, currency: DEFAULT_CURRENCY.CODE },
  ],
  user: { createdAt: fixtureDate, email: BUYER.email, emailVerified: true, id: BUYER.id, name: BUYER.name },
  ...overrides,
})

export const adminOrderDetail = (overrides: Partial<Order["detail"]["order"]> = {}): Order["detail"]["order"] => ({
  billingCountry: "DE",
  changedAt: fixtureDate,
  customerId: "cus_ada",
  description: "Complete",
  discount: { amount: { amount: 49.75, currency: DEFAULT_CURRENCY.CODE }, code: "LAUNCH", id: "dsc_launch", name: "Launch week" },
  id: "ord_complete",
  invoiceNumber: "SAASY-0001",
  placedAt: fixtureDate,
  productId: "prod_complete",
  refunded: { amount: 0, currency: DEFAULT_CURRENCY.CODE },
  status: POLAR.ORDER_STATUS.PAID,
  subscriptionId: null,
  termsCopied: true,
  total: { amount: 199, currency: DEFAULT_CURRENCY.CODE },
  user: { email: BUYER.email, id: BUYER.id, name: BUYER.name },
  ...overrides,
})

export const adminPolarOrder = (overrides: Partial<Order["polarOrder"]> = {}): Order["polarOrder"] => ({
  amounts: POLAR_AMOUNTS,
  billingCountry: "DE",
  billingName: "Ada GmbH",
  customerEmail: BUYER.email,
  customerName: BUYER.name,
  discountCode: "LAUNCH",
  discountName: "Launch week",
  invoiceUrl: "https://sandbox.polar.sh/invoices/ord_complete.pdf",
  orderStatus: POLAR.ORDER_STATUS.PAID,
  outcome: READ_OUTCOME.READY,
  refundable: { amount: 189, currency: DEFAULT_CURRENCY.CODE },
  ...overrides,
})

export const adminNoDisputes: Order["polarDetail"]["disputes"] = { disputes: [], outcome: READ_OUTCOME.READY }
