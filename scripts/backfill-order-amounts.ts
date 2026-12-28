import { createPolarCore } from "@polar-sh/sdk/2026-10"
import { createOrdersService } from "@polar-sh/sdk/2026-10/services/orders"
import { and, asc, eq, isNull, or } from "drizzle-orm"
import { readFile } from "node:fs/promises"
import process from "node:process"
import { parseEnv } from "node:util"

import { d1Database } from "~/src/integrations/cloudflare-d1/d1.database"
import { askPolarWithinLimit } from "~/src/integrations/polar/polar.rate-limit"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { order } from "~/src/modules/order/order.schema"
import { polarOrderAmounts } from "~/src/modules/order/order.utils"

import { attemptAsync } from "~/src/lib/errors/result"
import { parsedArguments } from "~/src/lib/programs/executables"

import { scriptsZodSchemas } from "~/scripts/scripts.zod"

const [environment, apply] = parsedArguments({
  schema: scriptsZodSchemas.backfillArguments,
  usage: `orders:backfill-amounts:<local|preview|production> [${PROGRAMS.APPLY_ARGUMENT}]`,
})

const settings = scriptsZodSchemas.polarSettings.parse(parseEnv(await readFile(`.env.${environment}`, "utf8")))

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

const writeAmounts = async ({
  pending,
  updates,
}: {
  readonly pending: number
  readonly updates: Awaited<ReturnType<typeof amountsUpdate>>
}): Promise<void> => {
  const [first, ...rest] = updates
  await (first && database.batch([first, ...rest]))

  const remaining = await database.$count(order, lacksAmounts)
  process.stdout.write(`Copied ${pending - remaining} of ${pending} orders. ${remaining} still have no amounts.\n`)

  if (remaining > 0) {
    process.exitCode = PROGRAMS.EXIT_CODE.FAILURE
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
    process.exitCode = PROGRAMS.EXIT_CODE.FAILURE
  }

  if (apply === PROGRAMS.APPLY_ARGUMENT) {
    await writeAmounts({ pending: pending.length, updates })

    return
  }

  process.stdout.write(
    `Dry run: ${updates.length} of ${pending.length} orders would be copied. Run it again with ${PROGRAMS.APPLY_ARGUMENT} to write them.\n`,
  )
}

await backfill()
