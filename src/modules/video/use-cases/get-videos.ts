import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { count, desc, eq, getTableColumns } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { paginationZodSchemas } from "~/src/modules/_core/zod/pagination"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { VIDEO } from "~/src/modules/video/video.constants"
import { video } from "~/src/modules/video/video.schema"
import type { Video } from "~/src/modules/video/video.types"

import { totalOf } from "~/src/lib/collections/total"

const lessonCount = db.$count(lesson, eq(lesson.videoId, video.id))

export const getVideos = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ video: ["read"] })])
  .validator((input: Video["getVideos"]) => paginationZodSchemas.pagination.parse(input))
  .handler(async ({ data }) => {
    const [rows, totals] = await db.batch([
      db
        .select({ ...getTableColumns(video), lessonCount })
        .from(video)
        .orderBy(desc(video.createdAt), desc(video.id))
        .limit(data.pageSize)
        .offset(data.pageIndex * data.pageSize),
      db.select({ total: count() }).from(video),
    ])

    return { rows, total: totalOf({ rows: totals, value: (row) => row.total }) }
  })

export const videosPageQuery = (input: Video["getVideos"] = {}) =>
  queryOptions({
    queryFn: () => getVideos({ data: input }),
    queryKey: [...VIDEO.QUERY_KEYS.LIST, paginationZodSchemas.pagination.parse(input)],
  })

export const videosQuery = videosPageQuery()
