import { type JSX, useState } from "react"

import { Autocomplete } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { SEARCH } from "~/src/modules/_core/constants/search"

import { useAdminPaletteGroups } from "~/src/hooks/admin/use-admin-palette-groups"
import { useDebouncedCallback } from "~/src/hooks/browser/use-debounced-callback"

import { totalOf } from "~/src/lib/collections/total"
import { rememberRecentCommand } from "~/src/lib/navigation/recent-commands"

import { AdminCommandPaletteStatus } from "~/src/presentation/components/custom/admin/admin-command-palette-status"
import { PaletteEmpty } from "~/src/presentation/components/custom/command-palette/palette-empty"
import { PaletteGroup } from "~/src/presentation/components/custom/command-palette/palette-group"
import { PaletteLink } from "~/src/presentation/components/custom/command-palette/palette-link"
import { PaletteList } from "~/src/presentation/components/custom/command-palette/palette-list"
import { PaletteSearch } from "~/src/presentation/components/custom/command-palette/palette-search"

export const AdminCommandPaletteCommands = (): JSX.Element => {
  const t = useTranslations("components.custom.command-palette")
  const [query, setQuery] = useState("")
  const [text, setText] = useState("")

  const { schedule } = useDebouncedCallback({ delay: SEARCH.DEBOUNCE_MS, onSettled: setText })
  const { groups, isSearching } = useAdminPaletteGroups({ query: query.trim(), text })

  return (
    <>
      <Autocomplete
        onInputChange={(value) => {
          setQuery(value)
          schedule(value.trim())
        }}
      >
        <PaletteSearch isSearching={isSearching} label={t("admin.placeholder")} />
        <PaletteList
          aria-label={t("admin.title")}
          renderEmptyState={() => <PaletteEmpty hint={t("admin.emptyHint")} isSearching={isSearching} />}
        >
          {groups.map((group) => (
            <PaletteGroup heading={group.heading} id={group.id} key={group.id}>
              {group.items.map((item) => (
                <PaletteLink
                  entry={item}
                  id={`${group.id}:${item.to}`}
                  key={item.to}
                  link={{ href: item.to }}
                  onAction={() => {
                    rememberRecentCommand(item)
                  }}
                />
              ))}
            </PaletteGroup>
          ))}
        </PaletteList>
      </Autocomplete>
      <AdminCommandPaletteStatus
        count={totalOf({ rows: groups, value: (group) => group.items.length })}
        isSearching={isSearching}
        query={query}
      />
    </>
  )
}
