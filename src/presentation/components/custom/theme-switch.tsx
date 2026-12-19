import type { JSX } from "react"

import { useHydrated } from "@tanstack/react-router"
import { useTheme } from "@wrksz/themes/client"
import { useTranslations } from "use-intl/react"

import { isThemeSelection } from "~/src/providers/theme-provider"

import { THEME, type ThemeSelection } from "~/src/presentation/theme"

import { FieldLabel } from "~/src/presentation/components/shadcn/field"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "~/src/presentation/components/shadcn/select"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const ThemeSwitch = (): JSX.Element => {
  const t = useTranslations("components.custom.theme-switch")
  const hydrated = useHydrated()

  const { theme, setTheme } = useTheme()

  if (!hydrated) {
    return <Skeleton className="h-9 w-full" />
  }

  const themeLabels = {
    dark: t("dark"),
    light: t("light"),
    system: t("system"),
  } satisfies Record<ThemeSelection, string>

  const selectedLabel = isThemeSelection(theme) ? themeLabels[theme] : t("placeholder")

  return (
    <Select
      className="w-full"
      placeholder={t("placeholder")}
      onChange={(value) => {
        if (isThemeSelection(value)) {
          setTheme(value)
        }
      }}
      {...(theme === undefined ? {} : { value: theme })}
    >
      <FieldLabel className="sr-only">{t("label")}</FieldLabel>
      <SelectTrigger className="h-9 w-full capitalize data-[size=default]:h-9">
        <SelectValue>
          {({ selectedText }) => {
            if (selectedText.length > 0) {
              return selectedText
            }

            return selectedLabel
          }}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>{t("label")}</SelectLabel>
          {THEME.THEMES.map((themeValue) => (
            <SelectItem key={themeValue} id={themeValue}>
              {themeLabels[themeValue]}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
