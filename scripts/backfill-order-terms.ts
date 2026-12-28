import { createPolarCore } from "@polar-sh/sdk/2026-10"
import { createOrdersService } from "@polar-sh/sdk/2026-10/services/orders"
import { and, asc, eq, isNull } from "drizzle-orm"
import { readFile } from "node:fs/promises"
import process from "node:process"
import { parseEnv } from "node:util"

import { d1Database } from "~/src/integrations/cloudflare-d1/d1.database"
import { askPolarWithinLimit } from "~/src/integrations/polar/polar.rate-limit"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { order } from "~/src/modules/order/order.schema"
import { polarOrderTerms } from "~/src/modules/order/order.utils"

import { attemptAsync } from "~/src/lib/errors/result"
import { parsedArguments } from "~/src/lib/programs/executables"

import { scriptsZodSchemas } from "~/scripts/scripts.zod"

const [environment] = parsedArguments({
  schema: scriptsZodSchemas.environmentArgument,
  usage: "orders:backfill:<local|preview|production>",
})

const settings = scriptsZodSchemas.polarSettings.parse(parseEnv(await readFile(`.env.${environment}`, "utf8")))

const orders = createOrdersService(createPolarCore({ accessToken: settings.POLAR_ACCESS_TOKEN, environment: settings.POLAR_SERVER }))
const database = d1Database(environment)
const lacksTerms = isNull(order.discountAmount)

const termsUpdate = async ({ id }: { readonly id: string }) => {
  const found = await attemptAsync(() => askPolarWithinLimit(() => orders.get(id)))

  if (found.ok) {
    return [
      database
        .update(order)
        .set(polarOrderTerms(found.value))
        .where(and(eq(order.id, id), lacksTerms)),
    ]
  }

  process.stdout.write(`Polar did not return order ${id}: ${found.error.message}\n`)

  return []
}

const backfill = async (): Promise<void> => {
  process.stdout.write(
    `Copying the discount and billing country of orders from the Polar ${settings.POLAR_SERVER} server into the ${environment} database\n`,
  )

  const pending = await database.select({ id: order.id }).from(order).where(lacksTerms).orderBy(asc(order.placedAt))
  const updates = await Array.fromAsync(pending, (row) => termsUpdate(row))

  const [first, ...rest] = updates.flat()
  await (first && database.batch([first, ...rest]))

  const remaining = await database.$count(order, lacksTerms)
  process.stdout.write(`Copied ${pending.length - remaining} of ${pending.length} orders. ${remaining} still have no copy.\n`)

  if (remaining > 0) {
    process.exitCode = PROGRAMS.EXIT_CODE.FAILURE
  }
}

await backfill()
