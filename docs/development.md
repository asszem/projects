# Development

## Start the site

Run `./start.sh` to install missing development dependencies and start the
live preview, then open the local URL printed by Vite. If `.env.editor` exists,
the script also starts the local publishing service. Changes
to source files, content, configuration, or project assets rebuild the preview
and refresh open tabs after a successful build. The preview uses `_site-dev/`.
A standalone `npm run build` writes the publishable site to `_site/`.

## Portfolio maintenance

Use `configuration/site.json` for site-wide appearance settings. Set
`roundedCornersForPhotos` to `false` for square image corners. It defaults
to `true`. Under `photoCornerRadius`, set `defaultRem` for general images
and detail artwork, `cardRem` for card artwork, `avatarPercent` for
portraits, and `socialIconRem` for social icons. Each radius accepts a
non-negative number in its named unit.

Edit `configuration/profile-card.json` for the profile card’s email, avatar,
and social links on the Contact page. In `configuration/header.json`, toggle
which header fields are visible. Edit the localized `header.title`,
`header.subtitle`, and `header.quote` fields in the language files. A `null`
value hides that field.

Set the shared `projectOrder` list in `configuration/main-page.json` to choose
which project folders to build and their default card order. Each project
lives in `projects/<project-id>/` and contains:

- `configuration/card.json` for the live URL, card options, card cover, and screenshot list.
- `configuration/page.json` for the detail hero, live-link label style, and each section’s settings, media, and bilingual copy.
- `content/hu.json` and `content/en.json` for localized project titles, card copy, and page introductions.
- `assets/screenshots/` for configured artwork. Set `image` in the card
  and page configurations to a project-relative screenshot path. If omitted,
  the card uses the first image by filename in `assets/cover-images/`, and
  the detail hero uses the card cover.

Set `displayUrl` to `true` to show the URL at the bottom of the card. List
screenshots as objects with an `image` path relative to the project folder,
such as `assets/screenshots/example.png`, and a `scaling` value.
The card title and metadata appear above the cover and summary. Set
`artworkPosition` to `top`, `bottom`, `left`, or `right` to position the
cover relative to the summary, or use `none` to omit the cover. For left and
right covers, the summary wraps beside the image and continues below it.

Set `featured` to `true` to move a card ahead of the other projects and show
a badge. `cardSize` sets the card width. Use `small` (17 rem), `medium` (21 rem),
or `big` (26 rem) for a predefined width. `auto` fits the content up to 24 rem.
Every width is capped by the available space. All sizes share the same type
scale, and card height follows the content.

Set `initialCardLoading` in `configuration/main-page.json` to choose the
desktop layout on each open or reload. Right-click the project area or
press Shift+F10 while it has focus to open the layout menu.

- **Spread cards** arranges projects in rows and is the default.
- **Circle** arranges projects clockwise, starting with the first featured card toward the upper left.
- **Stacked** puts all cards in a centered column.
- **Reset positions** gives each card a random position in its configured square, matching the `Initial` loading option. Set a unique `initialPosition` from 1 to 9, numbered left to right and top to bottom.

The desktop board scrolls when the arrangement needs more vertical space.
The `projectCardOpeningAnimation` settings in `configuration/main-page.json`
define the opening timing for `mobile` and `desktop`. The total opening time
is the sum of `centerMs`, `turnMs`, `holdMs`, and `expandMs`. Use positive
durations in milliseconds, or zero to skip the hold.
Closing has its own timing.

Layout changes move cards at their existing size. With reduced motion
enabled, cards appear directly in their new positions. Drag a card or use
Alt+Arrow keys on its title link to move it in Spread, Circle, or Initial.
Manual positions apply until the next layout change or reload.

Ctrl+right-click shows or hides the placement grid. Red dots track the cards’
centers. Yellow dots mark their top-left placement coordinates.

Set `category` and `status` alongside each project's `project-title` in the language
files to share those values between the card and the project page.
Both default to `null`, which hides the field
in that language. The catalog switches `categoryDisplay` and `statusDisplay`
default to `on`. Set either to `off` to hide the field in both languages.
Edit `ui.labels.category` and `ui.labels.status` for the text shown before
each value.

Enable `showCategoryFilter` or `showStatusFilter` in `configuration/header.json`
to show the available values for the active language in the homepage header.
Selections within a row match any of its selected values. When both rows have
selections, a card must match each row to stay bright.

In profile introductions, card summaries, project descriptions, and section
text, use `**bold**` for bold, `*italic*` for italics, `\n` for a line break,
and `\n\n` for a new paragraph. Start consecutive lines with `- ` to create
a bulleted list.

```json
{
  "summary": "**First line.**\n*Second line.*\n\n- First item\n- **Second item**"
}
```

In description and section-text arrays, each string starts a new block. Keep consecutive items in the same string to
render them as one list.

Keep shared header, profile, metadata, and UI copy in `content/hu.json` and
`content/en.json`. Write project copy in `projects/<project-id>/content/hu.json` and
keep the matching English translation in `projects/<project-id>/content/en.json`.
Replace `null` with a quoted string for an introduction or summary, or an
array of strings for a project description. Supported `null` fields fall back
to `configuration/placeholders.json`.

Within each project, edit `card.summary` for the main dashboard card and
`page.description` for the dedicated project page. Keep `project-title`
alongside those sections.

Name each project folder with a unique, stable, lowercase, hyphen-separated ID
such as `ma-megcsinalom`. Add that ID to `projectOrder` and use the folder
structure above. A detail page lives at `<project-id>/` relative to the
portfolio homepage, for example `/projects/ma-megcsinalom/` on GitHub Pages.
The build redirects the former `projects/<project-id>/` relative routes.
The IDs `about`, `contact`, `projects`, `assets`, and `src` are reserved.
The back link targets the homepage. Its `#projects` anchor remains available.
The build publishes artwork under `assets/projects/<project-id>/` and keeps the
project JSON files in the source tree.

### Project detail sections

In the project's `configuration/page.json`, the `sections` array controls
which sections appear below the main artwork and in what order. Each section
has an `id` unique within that project and a `layout` of `image-left`,
`image-right`, `stacked`, or `text-only`. Every section starts with its
heading. Stacked sections and narrow screens show the text before the image.
Use an empty `sections` array for a page without extra sections. Set the
shared category, status, and summary visibility in the root
`configuration/project-pages.json`.

Each section keeps its heading and paragraph array in `content.en` and
`content.hu`. Put the shared screenshot path under `media.image` and the
localized alternative text under `media.content.en.alt` and
`media.content.hu.alt`. This is a complete section for a standard detail page.

```json
{
  "id": "planning-board",
  "layout": "stacked",
  "content": {
    "en": { "title": "Planning view", "text": ["Plan your next move."] },
    "hu": { "title": "Tervezési nézet", "text": ["Tervezd meg a következő lépésed."] }
  },
  "media": {
    "image": "assets/screenshots/planning-board-and-command-panels_sectionStacked.png",
    "content": {
      "en": { "alt": "Hex grid beside the command panels." },
      "hu": { "alt": "Hatszögrács a parancspanelek mellett." }
    }
  }
}
```

### Language-specific artwork

Keep the shared file directly in `assets/screenshots/` or
`assets/cover-images/`. To override it, add a file with the same filename
and extension in that folder's `en/` or `hu/` subfolder. Keep the configured
path pointing to the shared file. For example, an English version of
`assets/screenshots/history.webp` goes in
`assets/screenshots/en/history.webp`. Any language without an override
uses the shared file. Create the language subfolders as needed.

This applies to card covers, detail heroes, and section images. For composed
media with different intrinsic dimensions, put `width` and `height` in the
corresponding media object's `content.en` or `content.hu`. Update `alt` and
`caption` in the same object. In a standard section you can also set `image`
inside a media translation to use a different screenshot path.

### Composed detail pages

Add `hero` to a project's `configuration/page.json` to enable the composed
layout. Set `hero.orientation` to `portrait` or `landscape`. Set
`hero.poster` to a section ID to reuse its primary image, or put a dedicated
media object directly under `hero.poster`. Give the poster its own image
files, including any presentation exports, to replace them independently
with the editor pencil. To select a different poster in configuration,
update its image paths, dimensions, and localized alternative text. For the hero introduction and
button, set `page.introTitle`, `page.description`, and `page.liveLabel` in
each localized content file.

Each composed media object needs a project-relative `image` under
`assets/screenshots/`, its intrinsic pixel `width` and `height`, and
localized `alt` with an optional `caption` under `content.en` and
`content.hu`. Use `media` for a section’s primary image and
`supportingMedia` for a second image below the copy. Omit both for
`text-only` sections. The section can show the hero’s live-app link with
`showLiveLink: true`. The URL comes from the project's `card.json`.

Optionally add `hero.videoSources` with project-relative WebM or MP4 paths in
`assets/` or `assets/screenshots/`. Add the files before referencing them.
The poster is available immediately and stays visible when playback is
unavailable or the visitor prefers reduced motion. Visitors can start playback
manually. See Ma Megcsinálom's project configuration for a complete example.

### Plinth mockups for project images

Add a `presentationImages` map to a composed media entry. Each view takes
an object with `image`, `width` and `height`. Set `phoneView` to
`left-edge`, `right-edge`, or `front` to select an export. When omitted,
the view defaults to `left-edge`. Enlarging the mockup opens the original
screenshot. Media without an export and heroes with video sources use the
original image or poster. The angle is baked into each export.
The Ma Megcsinálom! stills were exported from [Plinth](https://plinthmockups.com/iphone-mockup).

### Standard detail pages

Set the project's `urlType` to `button` for the localized Open project label
or `link` to label the same button with the URL without `https://`. The
default is `button`.

A section with a missing or `null` image uses the project's cover image.
Omit `media` for a text-only section. Missing or `null` `title` and `text`
values inside a translation use the localized defaults for its layout.

Set `scaling` to `auto` to fit artwork to its existing image area, or
`off` to use the image's natural size. Oversized project artwork and section
images scroll within their image area in `off` mode. Avatars and social icons
keep their existing slots, which crop oversized images in `off` mode.

- Set `scaling` in the project’s `card.json` for the card cover and in
  `page.json` for the detail-page cover. In `auto` mode, top and bottom
  covers fill a wide frame, and side covers fill a portrait column beside
  the text. Images retain their proportions and crop to the frame when
  needed. The board lays out cards using their resulting sizes. Mobile cards
  fill the available width and cap artwork at `9rem` tall.
- Set it beside `image` in the section’s `media` object to control the section image,
  or inside a media translation to override it for one language. Sections that
  use the cover inherit the page setting unless they specify their own.
- Set it beside `avatar` in `configuration/profile-card.json` for the
  profile and header portraits, or beside each social link’s `icon`.

An omitted setting defaults to `auto` unless inherited. Social platforms
control the sizing of the Open Graph preview image.

Ask Codex: "Translate the Hungarian copy I changed in this project's `hu.json`
into natural English. Update only the matching fields in the same folder's
`en.json`. Preserve project names unless I give an English title." Review the
English wording before building. For section copy, ask for the matching
translation in the same section of `configuration/page.json`. The build
reports the JSON path for invalid values.

Each generated page includes both languages. The language switch remembers the
selection in the browser and keeps the current URL. Edit
`configuration/starfield.json` to adjust the starfield.

## Live preview

The preview rebuilds the HTML and refreshes the browser when you save a JSON
file or a generation template. If a build fails, check the terminal for the
error. The preview keeps serving the last successful build until you fix it.

Run `npm run build` or `node src/build.mjs` to generate the complete static
site in `_site/`. The Vite preview serves this directory and watches `src/`,
`configuration/`, `content/`, and `projects/`.
Commit the source changes. The generated output is ignored by Git.

On the desktop dashboard, changing a category filter rearranges the visible
cards using the current layout. The board starts with `initialCardLoading`
from `configuration/main-page.json`. Manually placed cards keep their saved
coordinates through filter changes. Status filters dim cards in place.

Keep every code file at or below 500 lines. Refactor files into smaller modules
when they reach the limit. See [AGENTS.md](../AGENTS.md) for contributor guidance.

## GitHub Pages deployment

The shared link preview uses `src/assets/social-preview.png`. Update
`configuration/social-preview.json` when the public site URL or preview image
changes. Keep the public URL’s trailing slash so links resolve under the
repository path.

Set the repository's Pages source to **GitHub Actions** under **Settings →
Pages → Build and deployment**. The workflow builds from the source files and
publishes the static site on every push to `main`. You can also run it manually
from the repository's **Actions** tab.

The homepage header identity opens `about/`. Edit the About sections in `content/about/en.json` and `content/about/hu.json`. The portrait uses the same image as the header avatar, configured in `configuration/profile-card.json`.

## Contextual content editor

Type **IDKFA** on any portfolio page to open the editor toolbar, then choose
**Enter edit mode**. Add **`?edit`** to a page URL to enter edit mode directly.
Choose the pencil to the left of a field to edit its text or replace its image.
**Show header IDs** displays the ID and current title for editable headings.
Headings without an ID display their configuration key alongside the title.
**Show visual guides** displays a grid, using the card placement grid on the
homepage. **Close editor** hides the toolbar, pencils, and editor guides while
keeping pending edits in the current tab.
Switch between English and Hungarian on the page to edit each translation.
Apply changes to preview them, then use **Publish** to submit one batch.
The toolbar links to the deployment once GitHub Actions finishes.

Text edits cover visible header copy, profile copy, About sections, project
titles and summaries, and project detail text. Images can be replaced in
place, with editable alternative text for supported project screenshots.
Replacements preserve the existing dimensions and format. PNG, JPEG, and
WebP uploads are fitted to the frame with a centered crop. Replace a GIF
with another GIF of the same dimensions to preserve animation. A replacement
updates every occurrence of the same source file, including shared images
across languages. The public view remains the last successful deployment
until publishing finishes. Pending edits live in the current tab.

See [Enable publishing from your computer](editor-publishing.md) to set up
the local editor service and GitHub App. Without publishing configured, you
can still preview edits in the browser.

Adjust editor payload limits in `configuration/editor.json`. Run
`node --test tests/editor.test.mjs` to check the write allowlist and commit
behavior against mock data.
