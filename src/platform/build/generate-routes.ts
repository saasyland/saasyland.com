import { resolveConfig } from "vite-plus"

export const generateRoutes = async ({ meta }: { readonly meta: Pick<ImportMeta, "main"> }): Promise<void> => {
  if (meta.main) {
    await resolveConfig({}, "build")
  }
}

await generateRoutes({ meta: import.meta })
