# Portfolio repository instructions

Apply the global agentic development harness defaults in `~/.codex/AGENTS.md`. This file adds repository-specific guidance.

## Architecture

- This bilingual portfolio is a static site built with Node.js, HTML, CSS, and vanilla JavaScript. `src/build.mjs` generates the homepage, project detail pages, and Contact page in `_site/`. `src/js/load.mjs` loads and validates the JSON inputs. The Contact template and shared HTML helpers live in `src/pages/`.
- `configuration/` holds shared settings, including project order, project-page visibility, header, profile card, starfield, and placeholders. Shared copy lives in `content/hu.json` and `content/en.json`. Each `projects/<project-id>/` folder holds its own `configuration/card.json`, `configuration/page.json`, and `content/{hu,en}.json`. Keep each detail section's layout, media, and bilingual copy together in the `sections` array of `configuration/page.json`. Each generated page contains both languages, and the language switch preserves the current URL and remembers the selection.
- Browser scripts live in `src/js/` and styles in `src/css/`. `dashboard.js` handles card interactions, `project-layout.js` handles board placement, and `galaxy.js` draws the starfield. Shared interface assets live in `src/assets/`. Store project artwork in `projects/<project-id>/assets/cover-images/` and `projects/<project-id>/assets/screenshots/`. Reference screenshots relative to their project folder.
- `.github/workflows/pages.yml` builds with Node.js 24 and publishes `_site/` to GitHub Pages on pushes to `main` or manual dispatch. Use relative URLs for internal links and assets so the site works from the domain root and a repository subpath.

## Source and content conventions

- Use two-space indentation and follow the existing JavaScript, CSS, and JSON style. Keep each code file at or below 500 lines. Before an addition would exceed the limit, split the file by responsibility.
- Edit the generator, templates, configuration, or content and regenerate HTML with the build. Keep the generated `_site/` directory ignored. Escape values when interpolating them into HTML with the shared helper.
- Name each project folder with a unique, stable, lowercase, hyphen-separated ID and add it to `projectOrder` in `configuration/main-page.json`. The ID determines the URL path `projects/<project-id>/`. Store localized titles in `project-title`. Supported placeholder fields such as `card.summary` and `page.description` fall back to `configuration/placeholders.json` when set to `null`.
- See [the development guide](docs/development.md) for configuration fields, content editing, and preview behavior.

## Build and verification

- Run `npm run build` or `node src/build.mjs` to recreate `_site/`. The build runs without installing npm dependencies. For the live preview, install dependencies with `npm install` and run `npm run dev`. The Vite configuration in `src/vite.config.mjs` serves the generated pages and rebuilds on source edits.
- The repository has no checked-in automated test suite, linter, or coverage requirement. For JavaScript changes, run `node --check <changed-file>`. Use `git diff --check` for whitespace validation.
- Preview user-facing changes in both languages. For layout work, check the dashboard at desktop and narrow mobile widths and verify that all configured cards fit without scrolling. For interaction work, check keyboard activation, reduced motion, the detail page’s live-project link, and language switching on the same project URL.

## Contribution notes

For user-managed commits, use a short subject that describes the change, such as `feat: initial profile page`. Pull request descriptions summarize the change and verification, link a relevant issue when available, and include desktop or mobile screenshots for visual changes.
