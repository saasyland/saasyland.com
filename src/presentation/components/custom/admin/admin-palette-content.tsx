import { type JSX, useState } from "react"

import { Autocomplete } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { COMMAND_SEARCH_DEBOUNCE_MS } from "~/src/modules/_core/constants/search"

import { useAdminPaletteGroups } from "~/src/hooks/use-admin-palette-groups"
import { useDebouncedCallback } from "~/src/hooks/use-debounced-callback"

import { rememberRecentCommand } from "~/src/lib/recent-commands"

import { CommandGroup } from "~/src/presentation/components/shadcn/command"

import { AdminCommandPaletteStatus } from "~/src/presentation/components/custom/admin/admin-command-palette-status"
import { PaletteItem, PaletteList, PaletteSearch, usePaletteNavigation } from "~/src/presentation/components/custom/command-palette"

export const AdminPaletteContent = ({ onClose }: { readonly onClose: () => void }): JSX.Element => {
  const t = useTranslations("components.custom.command-palette")
  const [query, setQuery] = useState("")
  const [text, setText] = useState("")

  const search = useDebouncedCallback({
    callback: (value: string) => {
      setText(value)
    },

    delay: COMMAND_SEARCH_DEBOUNCE_MS,
  })

  const { open, preload } = usePaletteNavigation(onClose)
  const { groups, isSearching } = useAdminPaletteGroups({ query, text })

  return (
    <>
      <Autocomplete
        onInputChange={(value) => {
          setQuery(value)
          search.schedule(value.trim())
        }}
      >
        <PaletteSearch isSearching={isSearching} label={t("admin.placeholder")} />
        <PaletteList emptyHint={t("admin.emptyHint")} isSearching={isSearching} label={t("admin.title")} query={query}>
          {groups.map((group) => (
            <CommandGroup className="p-0 pb-2 last:pb-0" heading={group.heading} id={group.id} key={group.id}>
              {group.items.map((item) => (
                <PaletteItem
                  entry={item}
                  id={`${group.id}:${item.to}`}
                  key={`${group.id}:${item.to}`}
                  onAction={() => {
                    rememberRecentCommand(item)
                    open({ href: item.to })
                  }}
                  onPreload={() => {
                    preload({ href: item.to })
                  }}
                />
              ))}
            </CommandGroup>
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
