# Development

## Start the site

Run `npm install` once to install the development dependencies. Start the live
preview with `npm run dev`, then open the local URL printed by Vite. Save a JSON
or template file to rebuild the pages and refresh the browser automatically.

## Portfolio maintenance

Edit `configuration/profile-card.json` for the profile card’s email, avatar,
and social links on the Contact page. In `configuration/header.json`, toggle
which header fields are visible. Edit the localized `header.title`,
`header.subtitle`, and `header.quote` fields in the language files. A `null`
value hides that field. Edit
`configuration/project-cards.json` for project order, URLs, asset paths, and
the `displayUrl` card option. Set `displayUrl` to `true` to show a project's URL
at the bottom of its card. Each project has `cover-images/` and `screenshots/` folders under
`assets/projects/<project-id>/`. The build uses the first image in `cover-images/`
by filename.
List screenshot paths separately. Set `artworkPosition` to `top`, `bottom`,
`left`, `right`, or `none` to control how the image appears on the homepage pill.

Set `featured` to `true` to move a card ahead of the other projects and show
a badge. On wider screens, `cardSize` sets the card width. Use `small` for
half the standard grid span, `medium` for the standard span, `big` for
one and a half times that span, or `auto` to fit the content within a
standard grid slot.

Set `initialCardLoading` in `configuration/main-page.json` to choose the
desktop layout on each open or reload. `Spread` is the default and arranges
cards without overlap. `Circle` places them around the board, and `Stacked`
starts with the first card expanded. With `Initial`, each card gets a random
destination in its configured `initialPosition` square. Set a unique
`initialPosition` from 1 to 9 for each project. Squares are numbered left to
right and top to bottom across a three-by-three grid. With reduced motion
enabled, cards appear directly in the selected layout.

Right-click the project area or press Shift+F10 while it has focus to open
the layout menu. **Spread cards** rearranges the cards across the available
space without overlap. **Reset positions** gives every card a new position
within its configured starting square. Manual changes apply until the next
open or reload.
**Stacked** shows a stack with one project open
at a time. **Circle** arranges cards clockwise around the board, starting
with featured projects at the upper left and retaining card sizes. Choose
**Spread cards** or **Circle** to return to the board.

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

Use `\n` inside a JSON string to start a new paragraph in an introduction or
summary, for example `"intro": "First line.\nSecond line."`. Project descriptions
can use an array of strings, with each item rendered as a separate paragraph.

Write new copy in `content/hu.json`. Replace `null` with a quoted string for an
introduction or summary, or an array of strings for a project description. Use
the project ID to find the matching entry under `projects` in `content/en.json`.
Each language uses `configuration/placeholders.json` for its own `null` fields.

Within each project, edit `card.summary` for the main dashboard card and
`page.description` for the dedicated project page. Keep `project-title`
alongside those sections.

Assign each project a unique, stable `project-id` such as `ma-megcsinalom` in
`configuration/project-cards.json`. Use the same `project-id` in
`configuration/project-pages.json` and as the key under `projects` in both
locale files. This ID also sets the page path and asset folder. In the page
configuration, the project's
`sections` array controls which sections appear below the main artwork and
in what order. Each section has an `id` unique within that project and a
`layout` of `image-left`, `image-right`, `stacked` (image above text), or
`text-only`. Side-by-side layouts stack on narrow screens. Use an empty
`sections` array or omit the project entry to show the page without extra sections.

Set the project's `urlType` to `button` for the localized Open project label
or `link` to label the same button with the URL without `https://`. The
default is `button`.

For each project and language, put the section content under
`page.sections.<id>`. Set `title` to the section heading, `text` to an array
of paragraphs, and `image` to a repository-relative path in
`assets/projects/<project-id>/screenshots/`. Add `alt` for localized image
alternative text. A missing or `null` image uses the project's cover image.
Missing or `null` title and text fields use localized copy for the selected
layout.

Ask Codex: "Translate the Hungarian copy I changed in `content/hu.json` into
natural English. Update only the matching fields in `content/en.json`. Preserve
project names unless I give an English title." Review the English wording before
building. The build reports the JSON path when a field is omitted or invalid.

Each generated page includes both languages. The language switch remembers the
selection in the browser and keeps the current URL. Edit
`configuration/starfield.json` to adjust the starfield.

## Live preview

The preview rebuilds the HTML and refreshes the browser when you save a JSON
file or a generation template. If a build fails, check the terminal for the
error. The preview keeps serving the last successful build until you fix it.

Run `npm run build` or `node src/build.mjs` to generate the complete static
site in `_site/`. The Vite preview serves this directory and watches `src/`,
`configuration/`, `content/`, and `assets/`.
Commit the source changes. The generated output is ignored by Git.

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
