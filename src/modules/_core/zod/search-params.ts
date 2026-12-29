import * as zod from "zod"

const param = <Schema extends zod.ZodType>(schema: Schema): zod.ZodCatch<zod.ZodOptional<Schema>> => zod.optional(schema).catch(undefined)

const choice = <const Choice extends string>({
  choices,
  fallback,
}: {
  readonly choices: readonly Choice[]
  readonly fallback: NoInfer<Choice>
}): zod.ZodCatch<zod.ZodDefault<zod.ZodEnum<{ [Key in Choice]: Key }>>> => zod.enum(choices).default(fallback).catch(fallback)

const flag = (): zod.ZodCatch<zod.ZodOptional<zod.ZodBoolean>> => param(zod.boolean())

const number = ({ min }: { readonly min: number }): zod.ZodCatch<zod.ZodOptional<zod.ZodInt>> => param(zod.int().min(min))

const option = <const Option extends string>(
  options: readonly [Option, ...Option[]],
): zod.ZodCatch<zod.ZodOptional<zod.ZodEnum<{ [Key in Option]: Key }>>> => param(zod.enum(options))

const tableView = zod.record(zod.string(), zod.json())

const tables = () => param(zod.record(zod.string(), tableView))

const text = (): zod.ZodCatch<zod.ZodOptional<zod.ZodString>> => param(zod.string().nonempty())

export const searchParamsZodSchemas = { choice, flag, number, option, param, tables, text }
