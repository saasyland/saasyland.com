import { type JSX, useState } from "react"

import { Autocomplete } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { COMMAND_SEARCH_DEBOUNCE_MS } from "~/src/modules/_core/constants/search"

import { useAdminPaletteGroups } from "~/src/hooks/use-admin-palette-groups"
import { useDebouncedCallback } from "~/src/hooks/use-debounced-callback"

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

  const { schedule } = useDebouncedCallback({ callback: setText, delay: COMMAND_SEARCH_DEBOUNCE_MS })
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
          renderEmptyState={() => <PaletteEmpty hint={t("admin.emptyHint")} isSearching={isSearching} query={query} />}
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
        count={groups.reduce((total, group) => total + group.items.length, 0)}
        isSearching={isSearching}
        query={query}
      />
    </>
  )
}
