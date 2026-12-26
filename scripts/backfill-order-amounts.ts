import { createPolarCore } from "@polar-sh/sdk/2026-10"
import { createOrdersService } from "@polar-sh/sdk/2026-10/services/orders"
import { and, asc, eq, isNull, or } from "drizzle-orm"
import { readFile } from "node:fs/promises"
import process from "node:process"
import { parseEnv } from "node:util"
import * as zod from "zod"

import { d1Database } from "~/src/integrations/cloudflare-d1/d1.database"
import { POLAR_SERVER } from "~/src/integrations/polar/polar.boot"
import { askPolarWithinLimit } from "~/src/integrations/polar/polar.rate-limit"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { polarOrderAmounts } from "~/src/modules/order/order.polar"
import { order } from "~/src/modules/order/order.schema"

import { attemptAsync } from "~/src/lib/errors/result"
import { APPLY_ARGUMENT, FAILURE_EXIT_CODE, parsedArguments } from "~/src/lib/programs/executables"

const [environment, apply] = parsedArguments({
  schema: zod.tuple([zod.enum(ENVIRONMENT), zod.literal(APPLY_ARGUMENT).optional()]),
  usage: `orders:backfill-amounts:<local|preview|production> [${APPLY_ARGUMENT}]`,
})

const settingsSchema = zod.object({ POLAR_ACCESS_TOKEN: zod.string().trim().nonempty(), POLAR_SERVER: zod.enum(POLAR_SERVER) })
const settings = settingsSchema.parse(parseEnv(await readFile(`.env.${environment}`, "utf8")))

const orders = createOrdersService(createPolarCore({ accessToken: settings.POLAR_ACCESS_TOKEN, environment: settings.POLAR_SERVER }))
const database = d1Database(environment)
const lacksAmounts = or(isNull(order.subtotalAmount), isNull(order.netAmount), isNull(order.refundedTaxAmount))

const amountsUpdate = async ({ id }: { readonly id: string }) => {
  const found = await attemptAsync(() => askPolarWithinLimit(() => orders.get(id)))

  if (found.ok) {
    const amounts = polarOrderAmounts(found.value)
    process.stdout.write(`${id}: subtotal ${amounts.subtotalAmount}, net ${amounts.netAmount}, refunded tax ${amounts.refundedTaxAmount}\n`)

    return [
      database
        .update(order)
        .set(amounts)
        .where(and(eq(order.id, id), lacksAmounts)),
    ]
  }

  process.stdout.write(`Polar did not return order ${id}: ${found.error.message}\n`)

  return []
}

type AmountsUpdates = Awaited<ReturnType<typeof amountsUpdate>>

const writeAmounts = async ({ pending, updates }: { readonly pending: number; readonly updates: AmountsUpdates }): Promise<void> => {
  const [first, ...rest] = updates
  await (first && database.batch([first, ...rest]))

  const remaining = await database.$count(order, lacksAmounts)
  process.stdout.write(`Copied ${pending - remaining} of ${pending} orders. ${remaining} still have no amounts.\n`)

  if (remaining > 0) {
    process.exitCode = FAILURE_EXIT_CODE
  }
}

const backfill = async (): Promise<void> => {
  process.stdout.write(
    `Copying the subtotal, net amount and refunded tax of orders from the Polar ${settings.POLAR_SERVER} server into the ${environment} database\n`,
  )

  const pending = await database.select({ id: order.id }).from(order).where(lacksAmounts).orderBy(asc(order.placedAt))
  const answers = await Array.fromAsync(pending, (row) => amountsUpdate(row))
  const updates = answers.flat()

  if (updates.length < pending.length) {
    process.exitCode = FAILURE_EXIT_CODE
  }

  if (apply === APPLY_ARGUMENT) {
    await writeAmounts({ pending: pending.length, updates })

    return
  }

  process.stdout.write(
    `Dry run: ${updates.length} of ${pending.length} orders would be copied. Run it again with ${APPLY_ARGUMENT} to write them.\n`,
  )
}

await backfill()
