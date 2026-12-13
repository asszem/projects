# Frontend framework migration evaluation

- **Assessment date** — 2026-12-06
- **Git commit reviewed** — `9703b0a99715f07eb5d8396fb0781b98fc5f6ea6`

**Decision. Keep the current static build and defer migration.** The expected increase in project pages fits the existing generator. A framework becomes worth revisiting when the content workflow or dashboard interactions become harder to maintain.

## What the repository already supports

- The [generator](../src/build.mjs) builds the homepage, contact page, and one static page per project at `projects/<slug>/`. The current build was verified in a temporary directory and produced nine pages, including seven project pages.
- The [homepage configuration](../configuration/main-page.json) controls project order. Each [project folder](../projects/) contains its URLs, presentation settings, and localized copy. The shared Hungarian and English locale files hold site-wide copy. Both languages are included in each generated page, and the language switch keeps the current URL. [Language switching](../src/js/language.js)
- Projects that use the shared detail template can be added through configuration, copy, and assets. The existing template already supports descriptions, screenshots, and a live-project link. The output is static and deploys to GitHub Pages. [Development and deployment guide](development.md)

## First scaling constraint

The loader requires each project to have a unique `initialPosition` from 1 through 9. The build therefore rejects a tenth catalog entry. The homepage is also designed to fit all seven current cards in the viewport. Changing frameworks would still leave a product decision about how many cards to show on that board. [Catalog validation](../src/js/load.mjs#L117) · [Homepage styles](../src/css/portfolio.css)

Before adding the tenth project, consider showing featured projects on the interactive board and adding a scrollable all-projects index from the same catalog. That would give every project a discoverable link while keeping the board manageable. This is a future option.

## Framework options

| Option | Fit for this portfolio |
| --- | --- |
| **Current static build** | Best fit while detail pages share a layout and mainly need descriptions, screenshots, and a live-project link. Adding projects already works through the catalog and locale files, subject to the board limit. |
| **Astro** | Best framework candidate if project pages become long-form case studies or need reusable galleries and distinct sections. Content collections support schema validation and Markdown or MDX. Astro can deploy static pages to GitHub Pages and load Vue for interactive areas such as the homepage dashboard. [Content collections](https://docs.astro.build/en/guides/content-collections/) · [Vue integration](https://docs.astro.build/en/guides/integrations-guide/vue/) · [GitHub Pages deployment](https://docs.astro.build/en/guides/deploy/github/) |
| **Vue for the dashboard** | Worth considering if coordinating filters, layout modes, and card selection becomes difficult. Vue can manage that area within the existing static site. Drag geometry, keyboard movement, reduced motion, and saved positions would still require migration and testing. [Dashboard code](../src/js/dashboard.js) · [Layout code](../src/js/project-layout.js) · [Incremental Vue adoption](https://vuejs.org/guide/essentials/application.html#multiple-application-instances) |
| **Nuxt** | A Vue-first option if several routes begin sharing substantial interactive state and a common application architecture becomes useful. Nuxt can prerender static pages. The current content and interaction patterns provide little reason for a site-wide Vue app. [Nuxt prerendering](https://nuxt.com/docs/4.x/getting-started/prerendering) |

## When to revisit

If authoring richer pages becomes the bottleneck, pilot one bilingual case study in Astro using the existing content and URL structure. Verify direct links and asset paths under the GitHub Pages repository subpath, the live-project link, and language switching on the same URL before considering a wider move.

If dashboard maintenance becomes the bottleneck, evaluate Vue there first. Verify filtering, drag and keyboard movement, saved card positions, reduced motion, and desktop and narrow mobile layouts against the current behavior.
