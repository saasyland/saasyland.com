# Landing page videos

This directory is a separate Remotion project. Every video is rendered in each of the website's locales, and the finished videos and posters live in `src/presentation/assets/motion/<locale>/` at the repository root. Vite emits them with content hashes under `/assets/` for immutable caching, and the landing page loads only the files of its own locale. The app does not import Remotion, and its TypeScript and Vite checks exclude this directory.

Keep this source, its configuration and `package-lock.json` in Git. Keep the published `.webm`, `.mp4`, `.webp` and `.avif` files in `../src/presentation/assets/motion/<locale>/` tracked too: deployments serve them without running a renderer. Local `node_modules/`, `build/`, `dist/`, `out/` and `.cache/` directories are ignored. The root ignore rules also cover secrets and editor files here.

The separate package keeps the renderer, browser types and Remotion-specific lint rules outside the Cloudflare application. It uses npm's lockfile independently of the app's Bun lockfile. CI checks and bundles this source when it or a website file it imports changes.

GitHub's Dependabot alerts read this project's `package-lock.json`. Keep `npm audit` clean: upgrade the Remotion packages together to the latest release, and refresh the other packages within their ranges with `npm update`. Every dependency is pinned to its latest release, with two exceptions. `typescript` stays on the newest release that `typescript-eslint`, through `@remotion/eslint-config-flat`, accepts as a peer dependency until a `typescript-eslint` release accepts TypeScript 7. `@saasyland/stack`, `cn`, `lucide-react`, `react`, `react-dom` and `use-intl`, which this project shares with the website, are pinned to the lowest version the website's `package.json` accepts, because the compositions render website files and messages with them and merge their classes as the website does, and `../src/data/__test__/cli.test.ts` fails when the two differ. `overrides` lifts `semver`, which `@remotion/cli`, `@remotion/studio` and `@remotion/studio-server` pin to a release older than the fix for [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6), to the fixed release; delete the entry once a Remotion release allows it.

Composition IDs match their source filenames and the names passed to `ConceptLoop`, except `course-tour`, which `CourseShowcase` plays on request in the landing page's course block. Each composition's width and height come from `LANDING_VIDEO_SIZES` in `../src/data/landing-videos.ts`, its responsive poster widths from `LANDING_VIDEO_POSTER_WIDTHS` beside it, its duration from `src/timing.ts`, and its CRF and poster frame from `RENDERS` in `../scripts/remotion-landing-videos.ts`. `src/root.tsx` registers the compositions, and the app's `ConceptLoop` and `CourseShowcase` read the same tables for the `width`, `height` and `srcset` of each video, so a size is changed in one place. The app's `landing-videos.test.ts` fails when a locale lacks a video or a poster, when a file belongs to no video, when a poster no longer has its composition's size, or when a responsive poster's width differs from the width in its file name.

## Text on screen

Every word a video shows comes from the website's messages in the video's locale; no copy is typed into a composition. The website's admin, course and record copy is read under its own keys, so the videos change with the site. Copy that only the videos show lives in `../messages/<locale>/landing-videos.json`, and the page designer's in `landing-videos.page-designer.json`, translated in every locale like the rest of the site. Paths, commands, code and the output that tools print stay as the tools print them.

`bun run video:landing:render` gives each composition its props, `LandingVideoProps` in `../src/data/landing-videos.ts`: the locale, its messages as `../src/platform/translations/i18n-messages.ts` merges them, the opening chapters of the course `LANDING_TOUR_COURSE` from `../content/courses/saasy-land-courses.json` in that locale, and the repository facts the record and the cost curve print. `Plate` wraps every composition in use-intl's `IntlProvider`, so components read their copy with `useTranslations` and format numbers with `useFormatter`, and a missing message fails the render. The website's `bun run check:i18n` reads `src/` here as source too: a key a video reads must exist, and a key only a video reads counts as rendered.

`app-tour` shows the admin console that the CLI generates, because the hero places it under the CLI's install command. Its sidebar lists the entries of `ADMIN_NAVIGATION` from `../src/data/navigation.ts` that `GENERATED_ITEMS` in `src/lib/app-tour-navigation.ts` names, with each entry's label and icon, and its dashboard shows the statistics and the revenue card of the generated dashboard, so render `app-tour` again after the admin navigation changes. Its customers, orders and amounts are fictional and dated relative to 4 December 2026. Those entries carry their `lucide-react` icons, and the app's `node_modules` is not installed when this project is checked, so `tsconfig.json` and `remotion.config.ts` resolve `lucide-react` from this project's own dependencies. Test status illustrations omit changing suite counts; check actual results with `bun run test:coverage` at the repository root.

`@remotion/tailwind-v4` builds Tailwind CSS from `src/styles.css`, whose `@theme` holds the colours, text styles and radius of the videos. The colours are the app's dark theme tokens under their names in the `.dark` block of `../src/presentation/styles/globals.css`, and the app's `remotion-theme.test.ts` fails when a value differs. The videos add only the two hairlines; the order and user status badges take their amber and red from Tailwind's palette, as the app does. Each video's ground must match its surrounding surface. The fonts load the Latin, Latin Extended and Cyrillic subsets of the weights used here, the subsets the site serves. Japanese text falls back to the system's Japanese font, as it does on the site, chosen through the `lang` attribute that `Plate` sets, so render on macOS.

Components follow the website's [component conventions](../content/docs/conventions/components.en-US.mdx): one per file, in the folder of its composition under `src/components/`, with the timeline and the sample data several of them share in `src/lib/`. Looks are Tailwind classes, joined with `cn` from `src/lib/cn.ts`, which lists the theme's own text styles and radius so that a later class replaces them. `style` is only for a value computed from the frame or the props, such as an `interpolate` result.

Use frame-based animation. `app-tour`, `page-designer` and `course-tour` start and finish on the same frame and use frame 0 as their poster. `course-tour` opens and closes on `public/author.jpg`, the author's portrait. Other compositions fade to their background at both ends through `Plate`. The app keeps the poster visible for reduced motion and unsupported video formats.

## Editing

```sh
cd remotion
npm ci
npm run check
```

From the repository root, `bun run video:landing:studio [locale]` opens Studio on port 3001, beside the app on port 3000, with the props of one locale, English by default. `npm run dev` alone opens Studio without messages, and every composition then stops at its first message. `npm run format` formats this project. `npm run bundle` checks the composition bundle and writes it to the ignored `build/` directory.

## Rendering

From the repository root:

```sh
bun run video:landing:render
bun run video:landing:render app-tour course-tour --locale de-DE --locale ja-JP
```

The first renders every composition in every locale, and the second only the compositions and locales it names; a full render takes a few hours. Each run bundles this project once into its own temporary directory, so several runs for different locales can render side by side; give each its own `--port` for Remotion's render server, as also when another server already holds the port Remotion would pick, and lower `--concurrency` on a busy machine, where too many browser tabs time out. For each locale and composition, the script:

- renders the video as VP9 WebM without an audio track at its CRF, 38 for `app-tour` and `page-designer` and 36 for the rest, at 60 fps;
- renders the still at its poster frame and writes the full-size poster with `cwebp -q 90` and each responsive poster from the same PNG with `cwebp -q 82 -m 6 -sharp_yuv -resize <width> 0`, named `{composition}-{width}.webp`;
- for `course-tour`, which plays with the browser's controls when a visitor presses it, also renders an H.264 MP4 at CRF 24 for browsers without WebM and writes AVIF posters at 1600 and 800 pixels with the application's `sharp`.

Install the [WebP command-line tools](https://developers.google.com/speed/webp/docs/precompiled) for `cwebp`. Keep the full-size poster for high-density displays: `ConceptLoop` supplies the candidates through native `srcset`, and the browser chooses according to the rendered width and pixel density. A media-constrained preload gives the hero image high priority on desktop. Images load lazily elsewhere. The image remains visible for reduced motion or failed playback and is hidden once the video starts playing.

Render the videos again after changing any visible content or the messages they show, and check product loops at frame 0 and their final frame before committing the new files.
