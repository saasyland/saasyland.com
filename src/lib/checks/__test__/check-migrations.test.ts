import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { DRIZZLE_PROJECT } from "~/src/integrations/drizzle-orm/drizzle.config"

import { CHECKS } from "~/src/modules/_core/constants/checks"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { checkMigrations, findMigrationProblems } from "~/src/lib/checks/check-migrations"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { captureProgramOutput } from "~/src/lib/testing/lib/program-output"

const CREATE_NOTE = "CREATE TABLE `note` (`id` text PRIMARY KEY NOT NULL, `title` text);"
const DROP_TITLE = "ALTER TABLE `note` DROP COLUMN `title`;"
const NOTE = JSON.stringify({ tables: { note: { columns: { id: {}, title: {} } } } })
const NOTE_WITHOUT_TITLE = JSON.stringify({ tables: { note: { columns: { id: {} } } } })

describe(findMigrationProblems, () => {
  it.each([
    { change: "drops a column", lost: ["note.title"], sql: DROP_TITLE },
    { change: "renames a column", lost: ["note.title"], sql: "ALTER TABLE `note` RENAME COLUMN `title` TO `heading`;" },
    { change: "drops a table", lost: ["note.id", "note.title"], sql: "DROP TABLE `note`;" },
    { change: "renames a table", lost: ["note.id", "note.title"], sql: "ALTER TABLE `note` RENAME TO `memo`;" },
    {
      change: "builds a table again without one of its columns",
      lost: ["note.title"],
      sql: "CREATE TABLE `__new_note` (`id` text PRIMARY KEY NOT NULL); DROP TABLE `note`; ALTER TABLE `__new_note` RENAME TO `note`;",
    },
  ])("refuses a migration that $change", ({ lost, sql }) => {
    const directory = createContentDirectory({
      "20270101000000_change.sql": sql,
      [CHECKS.MIGRATIONS.LAST_UNCHECKED]: CREATE_NOTE,
      "meta/20261219153000_snapshot.json": NOTE,
      "meta/20270101000000_snapshot.json": NOTE,
    })

    expect(findMigrationProblems(directory)).toStrictEqual(
      lost.map((column) => `20270101000000_change.sql takes away ${column}, which the code before it still uses`),
    )
  })

  it.each([
    { change: "adds a table and a column", sql: "CREATE TABLE `tag` (`id` text); ALTER TABLE `note` ADD `body` text;" },
    {
      change: "builds a table again with all its columns, the way Drizzle changes a constraint",
      sql: "CREATE TABLE `__new_note` (`id` text, `title` text NOT NULL); DROP TABLE `note`; ALTER TABLE `__new_note` RENAME TO `note`;",
    },
  ])("accepts a migration that $change", ({ sql }) => {
    const directory = createContentDirectory({
      "20270101000000_change.sql": sql,
      [CHECKS.MIGRATIONS.LAST_UNCHECKED]: CREATE_NOTE,
      "meta/20261219153000_snapshot.json": NOTE,
      "meta/20270101000000_snapshot.json": NOTE,
    })

    expect(findMigrationProblems(directory)).toStrictEqual([])
  })

  it("accepts a migration that drops a column the code gave up in an earlier release", () => {
    const directory = createContentDirectory({
      "20270101000000_give_up.sql": "SELECT 1;",
      "20270201000000_drop.sql": DROP_TITLE,
      [CHECKS.MIGRATIONS.LAST_UNCHECKED]: CREATE_NOTE,
      "meta/20261219153000_snapshot.json": NOTE,
      "meta/20270101000000_snapshot.json": NOTE_WITHOUT_TITLE,
      "meta/20270201000000_snapshot.json": NOTE_WITHOUT_TITLE,
    })

    expect(findMigrationProblems(directory)).toStrictEqual([])
  })
})

describe(checkMigrations, () => {
  it("names the migration, the column and the rule, and fails", () => {
    const output = captureProgramOutput()

    checkMigrations(
      createContentDirectory({
        [join(DRIZZLE_PROJECT.out, CHECKS.MIGRATIONS.LAST_UNCHECKED)]: CREATE_NOTE,
        [join(DRIZZLE_PROJECT.out, "20270101000000_change.sql")]: DROP_TITLE,
        [join(DRIZZLE_PROJECT.out, "meta/20261219153000_snapshot.json")]: NOTE,
        [join(DRIZZLE_PROJECT.out, "meta/20270101000000_snapshot.json")]: NOTE_WITHOUT_TITLE,
      }),
    )

    expect(output.stderr()).toBe(
      `20270101000000_change.sql takes away note.title, which the code before it still uses. ${CHECKS.MIGRATIONS.RULE}\n`,
    )
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it("accepts the repository's own migrations", () => {
    const output = captureProgramOutput()

    checkMigrations()

    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
  })
})
