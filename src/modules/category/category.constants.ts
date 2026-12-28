const ICON = {
  ARCHIVE: "Archive",
  FOLDER_OPEN: "FolderOpen",
  PUZZLE: "Puzzle",
} as const

const KIND = {
  CATEGORY: "category",
  COLLECTION: "collection",
} as const

const VISIBILITY = {
  HIDDEN: "hidden",
  PUBLIC: "public",
} as const

export const CATEGORY = {
  ICON,
  ICONS: [ICON.ARCHIVE, ICON.FOLDER_OPEN, ICON.PUZZLE],
  KIND,
  KINDS: [KIND.CATEGORY, KIND.COLLECTION],
  MUTATION_KEYS: {
    CREATE: ["category", "createCategory"],
    DELETE: ["category", "deleteCategory"],
    UPDATE: ["category", "updateCategory"],
  },
  NAME_MAX_LENGTH: 255,
  QUERY_KEYS: {
    ALL: ["category"],
    LIST: ["category", "getCategories"],
  },
  SORT_COLUMNS: ["name", "visibility", "createdAt", "updatedAt"],
  VISIBILITIES: [VISIBILITY.PUBLIC, VISIBILITY.HIDDEN],
  VISIBILITY,
} as const
