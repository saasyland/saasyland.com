import type { JSX, ReactNode } from "react"

import { useTranslations } from "use-intl/react"

import type { SettingsTab } from "~/src/data/auth"

import { Card, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"
import { TabsContent } from "~/src/presentation/components/shadcn/tabs"

export const SETTINGS_ROW_CLASS = "gap-3 px-(--card-spacing) py-4 @md/field-group:gap-8"

export const SETTINGS_CONTROL_CLASS = "flex flex-col gap-3 @md/field-group:shrink-0 @md/field-group:basis-64"

export const SETTINGS_ACTIONS_CLASS = "flex flex-wrap justify-end gap-2 @md/field-group:shrink-0"

interface SettingsSectionProps {
  readonly children: ReactNode
  readonly id: SettingsTab
}

export const SettingsSection = ({ children, id }: SettingsSectionProps): JSX.Element => {
  const t = useTranslations("components.custom.settings.sections")

  return (
    <TabsContent className="min-w-0" id={id}>
      <Card className="gap-0 pb-0">
        <CardHeader className="border-b">
          <CardTitle>
            <h2>{t(`${id}.title`)}</h2>
          </CardTitle>
          <CardDescription>{t(`${id}.description`)}</CardDescription>
        </CardHeader>
        <FieldGroup className="gap-0 divide-y divide-border">{children}</FieldGroup>
      </Card>
    </TabsContent>
  )
}
