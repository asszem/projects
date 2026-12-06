# Repository Guidelines

## Project Structure

- `configuration/` stores site settings, including the project catalog, project-page layouts, profile card, and starfield. Write Hungarian copy in `content/hu.json` and keep reviewed English translations in `content/en.json`.
- `src/build.mjs` generates the homepage, project pages, and Contact page in `_site/`. The Contact template and shared HTML helpers live in `src/pages/`. Each generated page includes both translations and the language switch keeps the current URL.
- `src/js/` contains JavaScript modules, `src/css/` contains stylesheets, and `src/assets/` contains interface images, icons, and fonts. Keep cover images and screenshots in `cover-images/` and `screenshots/` under `assets/projects/<project-id>/`. `dashboard.js` handles card interactions, and `galaxy.js` draws the starfield.
- GitHub Actions publishes `_site/` to GitHub Pages. Use relative URLs so the generated site works from the domain root or a repository subpath.

## Build and Local Development

- Run `npm run build` or `node src/build.mjs` to recreate the static site in `_site/`. Edit the source and verify the generated output. Keep `_site/` out of version control.
- Run `npm install` and `npm run dev` for the Vite preview. Its configuration lives in `src/vite.config.mjs`, and the preview rebuilds and refreshes on source edits. See [the development guide](docs/development.md).
- `node --check src/js/dashboard.js` checks JavaScript syntax. Substitute the path of any changed JavaScript module. Run `git diff --check` to catch whitespace errors.

## Coding Style and Naming

Use two-space indentation and follow the existing JavaScript, CSS, and JSON style. Assign a unique, stable `project-id` such as `ma-megcsinalom` in `configuration/project-cards.json`. Use the same ID in `configuration/project-pages.json` and as the key under `projects` in both locales. The lowercase, hyphen-separated ID also sets the page path and asset folder. Store the localized display text in `project-title`. A `null` copy field uses `configuration/placeholders.json` for that locale. Escape values when interpolating them into generated HTML.

Keep every code file at or below 500 lines. When a file reaches 500 lines, refactor it into smaller files grouped by responsibility before adding more code. For generated HTML, make the change in the generator or templates and regenerate the pages.

## Testing

The repository has no checked-in test suite, linter, or coverage requirement. Preview both languages after changes. For layout work, check the dashboard at desktop and narrow mobile widths and verify that all seven cards fit without scrolling. For interaction work, check keyboard activation, reduced motion, the detail page’s live-project link, and language switching on the same project.

## Commits and Pull Requests

Recent commits use short `feat:` subjects, such as `feat: initial profile page`. Describe the change in the subject. In pull requests, summarize what changed and how you verified it. Link a relevant issue when one exists and include desktop or mobile screenshots for visual changes.
