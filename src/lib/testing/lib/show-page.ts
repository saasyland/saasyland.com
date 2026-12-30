import type { RegisteredRouter } from "@tanstack/react-router"

export const showPage = ({ path, router }: { readonly path: string; readonly router: RegisteredRouter }): void => {
  const { latestLocation } = router

  router.emit({
    fromLocation: latestLocation,
    hashChanged: false,
    hrefChanged: true,
    pathChanged: true,
    toLocation: { ...latestLocation, pathname: path },
    type: "onRendered",
  })
}
