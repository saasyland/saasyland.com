import { useLocation } from "@tanstack/react-router"
import * as zod from "zod"

import { searchText } from "~/src/lib/http/search-params"

const prefilledEmailSchema = zod.object({ email: searchText() })

export const usePrefilledEmail = (): string =>
  useLocation({ select: (location) => prefilledEmailSchema.parse(location.search).email ?? "" })
