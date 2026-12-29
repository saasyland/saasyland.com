import { FLOW_FEATURE, FLOW_STATUS } from "~/e2e/data/flows"
import type { E2e } from "~/e2e/e2e.types"

export const PAYMENTS_FLOWS = [
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-revenue",
    outcome:
      "The dashboard totals the paid orders of the last 7, 30 or 90 days per currency, refunds subtracted and pending orders left out, compares each figure with the period before it, and keeps the period in the address after a reload",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-dashboard.spec.ts",
        title: "the dashboard totals the seeded orders per currency, refunds subtracted, and keeps the period it follows after a reload",
      },
      {
        spec: "admin-dashboard.spec.ts",
        title: "a press on a dashboard panel right after a full load hydrates the console takes effect, however late the scripts arrive",
      },
      { spec: "admin-dashboard.spec.ts", title: "a change of period keeps the dashboard on screen and waits for no script" },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-sales-group",
    outcome:
      "The admin menu lists Orders under Sales and only Products under Catalog, on a desktop and in the phone's sidebar, and Orders opens /admin/orders",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-dashboard.spec.ts",
        title: "the admin menu files orders under Sales and keeps the products and discount codes under Catalog, on a desktop and a phone",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-orders-list",
    outcome:
      "/admin/orders lists the orders copied from Polar, searched by order, customer or product and filtered by status and product on the server, and opens an order with Polar's live payment, discount, billing country and invoice",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-orders.spec.ts",
        title: "the admin finds the buyer's orders by search, status and product, and opens one with Polar's live payment",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-order-disputes",
    outcome:
      "An order page lists the payment disputes Polar records on the order, newest first, with their status, amount, opening time, reason and evidence deadline and what a lost or won dispute means for a licence, says when there is none, and says without an error when Polar does not share them",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-orders.spec.ts",
        title: "the admin reads the payment dispute Polar records on an order, and that an order without one has none",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-orders-discount-country",
    outcome:
      "/admin/orders shows each order's discount and billing country from the copy, filters by any discount, no discount, one discount and the billing country on the server, and says nothing matches a filter that finds no order",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-orders.spec.ts",
        title: "the admin filters the buyer's orders by discount and billing country, and sees both in the list",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-orders-total-days-sort",
    outcome:
      "/admin/orders filters the orders by a range of totals and by the days they were placed, and sorts them by their total, all on the server",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-orders.spec.ts",
        title: "the admin narrows the buyer's orders by total and day and sorts them by total on the server",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-orders-live-filter",
    outcome:
      "/admin/orders highlights the status under the pointer, and each status the admin ticks shows at once as a chip in the toolbar and in the results while the filter stays open",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-orders.spec.ts",
        title: "the admin ticks two statuses and sees each one as a chip and in the results while the filter stays open",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-orders-layout",
    outcome:
      "/admin/orders hides, shows, pins and moves its columns, keeps that layout in the browser after a reload and puts the defaults back on reset",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-orders.spec.ts",
        title: "the admin hides, shows, pins and moves columns, keeps the layout after a reload and resets it",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-orders-export",
    outcome: "/admin/orders downloads every order the search and filters find, across pages, as a CSV of the visible columns",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "admin-orders.spec.ts", title: "the admin exports the orders the search finds to a CSV with the visible columns" }],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-orders-keyboard",
    outcome: "/admin/orders filters the orders, hides a column, resizes one and selects a row with the keyboard alone",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "admin-orders.spec.ts", title: "the admin filters, hides a column, resizes one and selects a row from the keyboard" }],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-order-polar-unavailable",
    outcome: "An order page whose order Polar does not answer for shows the saved copy and says Polar could not be reached",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-orders.spec.ts",
        title: "an order Polar does not answer for shows the saved copy and says Polar could not be reached",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-customers-list",
    outcome:
      "/admin/users/customers lists every Polar customer with their account, order count and what they paid after refunds per currency, and opens their profile with their orders and licence",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-orders.spec.ts",
        title: "the customers tab lists the buyer with their orders and what they paid after refunds, and opens their profile",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-customers-grid",
    outcome:
      "/admin/users/customers filters its customers by order count and email verification on the server, sorts them by order count, and keeps the columns the admin showed and hid after a reload",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-orders.spec.ts",
        title: "the admin filters the customers by order count and verification, sorts them and keeps the layout after a reload",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-refund-order",
    outcome:
      "The admin refunds all or part of an order in Polar from its page in /admin/orders with a reason and a note, the audit log records which admin refunded which order, and once Polar reports the full refund the buyer's licence is marked refunded",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-refunds.spec.ts",
        title:
          "the admin refunds an order from its page in Polar, the audit log names the admin and the order, and once Polar reports the full refund the buyer's licence is marked refunded",
      },
      {
        spec: "closing-overlays.spec.ts",
        title: "a press on Refund while the reason list is still closing reaches Refund and keeps the chosen reason",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-refund-once",
    outcome:
      "When the answer to a refund is lost on the way back, pressing Refund again in the same dialog sends the same request key, so Polar refunds the order once and the dialog closes",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-refunds.spec.ts",
        title: "a refund whose answer is lost on the way back is not made twice when the admin presses Refund again",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-payments-tables-address",
    outcome:
      "The tables of orders and customers, filtered, sorted and on their second page, show the same rows after a reload, from a link opened in a browser without the saved layout and with the back button, and an address with wrong parameters opens the standard view",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "admin-orders.spec.ts", title: "the orders table keeps its filter, sorting and page in the address" },
      { spec: "admin-orders.spec.ts", title: "the customers table keeps its filter, sorting and page in the address" },
      { spec: "admin-orders.spec.ts", title: "an address with wrong parameters opens the standard view of a table" },
    ],
  },
] as const satisfies readonly E2e["flow"][]
