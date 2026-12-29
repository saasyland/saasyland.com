import { FLOW_FEATURE, FLOW_STATUS } from "~/e2e/data/flows"
import type { E2e } from "~/e2e/e2e.types"

export const PRODUCTS_FLOWS = [
  {
    feature: FLOW_FEATURE.ADMIN_PRODUCTS,
    id: "admin-products-list",
    outcome:
      "/admin/products lists every product of the Polar organisation with its prices, its licence key's activation limit, its status and a link to it in Polar, and beside each the paid orders and what buyers paid after refunds per currency, from the copies of the orders in D1",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-products.spec.ts",
        title:
          "the product list shows the Polar catalogue with each product's prices, licence key and status, and its sales and what buyers paid from the copies of the orders",
      },
      { spec: "workspaces.spec.ts", title: "admin opens /admin/products without an error" },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PRODUCTS,
    id: "admin-products-grid",
    outcome:
      "/admin/products searches the Polar products by name, filters them by status, sorts them by sales both ways, and keeps the column the admin hid after a reload until the layout is reset",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-products.spec.ts",
        title:
          "the admin searches the products, filters them by status, sorts them by sales both ways, hides a column and keeps the layout after a reload",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PRODUCTS,
    id: "admin-create-product",
    outcome:
      "The admin creates a product in Polar from /admin/products with its name, description, one-time price and status, and it appears in the product list",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-products.spec.ts",
        title: "the admin creates a product in Polar, edits its name, description and status, archives it and restores it",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PRODUCTS,
    id: "admin-edit-product",
    outcome:
      "The admin edits a product's name, description and status in Polar from its row in /admin/products, and the list shows the change; a product the pricing page sells keeps its status",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-products.spec.ts",
        title: "the admin creates a product in Polar, edits its name, description and status, archives it and restores it",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PRODUCTS,
    id: "admin-delete-product",
    outcome:
      "The admin archives a product in Polar from its row in /admin/products after confirming, so nobody can buy it, and restores it the same way; Polar keeps a sold product instead of deleting it",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-products.spec.ts",
        title: "the admin creates a product in Polar, edits its name, description and status, archives it and restores it",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PRODUCTS,
    id: "admin-categories",
    outcome: "The admin creates, renames and deletes product categories",
    reason: "The category server functions have no screen.",
    status: FLOW_STATUS.TO_BUILD,
  },
  {
    feature: FLOW_FEATURE.ADMIN_PRODUCTS,
    id: "admin-change-price",
    outcome: "The admin changes a tier's price, and the landing page, the licence offer and the checkout charge the new price",
    reason: "Prices are set on the Polar products, which the site reads; no admin screen changes them yet.",
    status: FLOW_STATUS.TO_BUILD,
  },
  {
    feature: FLOW_FEATURE.ADMIN_PRODUCTS,
    id: "admin-pricing-models",
    outcome: "The admin sets up one-time and recurring pricing models for a product",
    reason: "There is no pricing screen; prices are set on the Polar products, which the site reads.",
    status: FLOW_STATUS.TO_BUILD,
  },
  {
    feature: FLOW_FEATURE.ADMIN_PRODUCTS,
    id: "admin-discounts",
    outcome:
      "The admin creates a discount code in Polar from /admin/discounts with what it takes off, the payments it applies to, a use limit and a last day, sees it listed with its uses and status, and deletes it",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-discounts.spec.ts",
        title: "the admin creates a discount code in Polar, sees it with its uses, end and status, and deletes it",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "checkout-discount-code",
    outcome:
      "A buyer at the full tier price enters a discount code created in /admin/discounts on Polar's checkout and pays the discounted price; a regional or an upgrade price takes no code",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "checkout-prices.spec.ts",
        title:
          "checkout at a reduced price › a buyer at the full price enters a discount code created in the admin on Polar's checkout and pays the discounted price",
      },
      {
        spec: "checkout-prices.spec.ts",
        title:
          "checkout at a reduced price › a buyer from a regional-price country pays the whole-dollar price the cards show, or the full price after declining it",
      },
      {
        spec: "checkout-prices.spec.ts",
        title:
          "checkout of an upgrade › a Core owner who picks Complete pays the difference and keeps the key, now with Complete's machines",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PRODUCTS,
    id: "admin-products-tables-address",
    outcome:
      "Each table of products and discount codes that is filtered, sorted and on its second page shows the same rows after a reload, from a link opened in a browser without the saved layout and with the back button",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "admin-products.spec.ts", title: "the products table keeps its filter, sorting and page in the address" },
      { spec: "admin-discounts.spec.ts", title: "the discount codes table keeps its filter, sorting and page in the address" },
    ],
  },
] as const satisfies readonly E2e["flow"][]
