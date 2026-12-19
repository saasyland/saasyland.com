import type { Order } from "~/src/modules/order/order.types"

export const customerAccountIds = (customers: readonly Pick<Order["customerRow"], "user">[]): string[] =>
  customers.flatMap(({ user }) => (user === null ? [] : [user.id]))
