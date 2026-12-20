import { phoneScreen } from './pages/phone-screen.mjs';
import { copyFile, cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { headerFilters, initialCardLoading, languages, photoRounding, projectCardOpeningAnimation, projectPage, profile, projects, showHeaderAvatar } from './js/load.mjs';

import { composedDetail } from './pages/project-detail.mjs';
import { aboutPage, aboutPath } from './pages/about.mjs';
import { contactPage, contactPath } from './pages/contact.mjs';
import { copyText, escape, paragraph, plainText } from './pages/html.mjs';

import { editable, editableImage, projectFile, sharedFile } from './editor/fields.mjs';
import { editorOrigin } from './editor/loopback.mjs';

const editorSettings = JSON.parse(await readFile(new URL('../configuration/editor.json', import.meta.url), 'utf8'));
if (typeof editorSettings.triggerSequence !== 'string' || !/^[a-z]+$/.test(editorSettings.triggerSequence)) {
  throw new Error('configuration/editor.json → triggerSequence must contain lowercase letters');
}
const editorEndpoint = process.env.PORTFOLIO_EDITOR_URL || '';
if (editorEndpoint) editorOrigin(editorEndpoint);

const outputRoot = new URL(process.argv.includes('--dev') ? '../_site-dev/' : '../_site/', import.meta.url);
const starfield = JSON.parse(await readFile(new URL('../configuration/starfield.json', import.meta.url), 'utf8'));
const socialPreview = JSON.parse(await readFile(new URL('../configuration/social-preview.json', import.meta.url), 'utf8'));
const socialImageUrl = new URL(socialPreview.image, socialPreview.siteUrl).href;
const mobileMedia = '(max-width: 43rem), (max-width: 56rem) and (hover: none) and (pointer: coarse)';
const { roundedCornersForPhotos, defaultRem, cardRem, avatarPercent, socialIconRem } = photoRounding;
const photoStyles = roundedCornersForPhotos
  ? `--photo-radius:${defaultRem}rem;--card-photo-radius:${cardRem}rem;--avatar-radius:${avatarPercent}%;--social-icon-radius:${socialIconRem}rem`
  : '';

function projectTitle(project, language) {
  return escape(project.title[language]);
}

function projectArt(project, language, base, isCard = false) {
  const scaling = isCard ? project.scaling : project.pageScaling;
  const image = (isCard ? project.coverImage : project.heroImage)[language];
  const preview = (isCard ? project.cardPreview : project.heroPreview)[language];
  if (!isCard && project.phone) {
    return phoneScreen(`<img${editableImage(image)} src="${base}${escape(image)}" alt="">`, project.phone, language);
  }
  const mobileArt = scaling === 'auto' && preview
    ? `${base}${escape(preview)}`
    : isCard && scaling === 'off' && 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  const mobileSource = mobileArt ? `<source media="${mobileMedia}" srcset="${mobileArt}">` : '';
  return `<picture class="project-art project-art-${project.projectId}" data-scaling="${scaling}">${mobileSource}<img${editableImage(image, scaling === 'auto' && preview)} src="${base}${escape(image)}" alt=""></picture>`;
}

function projectFilters(language) {
  const rows = Object.entries(headerFilters).filter(([, enabled]) => enabled).map(([field]) => {
    const values = new Set(projects.map((project) => project[field][language]).filter((value) => value !== null));
    if (!values.size) return '';
    const buttons = [...values].map((value) => (
      `<button type="button" data-project-filter="${field}" value="${escape(value)}" aria-pressed="false">${escape(value)}</button>`
    )).join('');
    return `<div class="header-filter-row" role="group" aria-label="${escape(languages[language].labels[field])}">${buttons}</div>`;
  }).join('');
  return rows ? `<div class="header-filters">${rows}</div>` : '';
}

function pageHeading(language, path) {
  const words = languages[language];
  if (path === aboutPath) return words.aboutMe;
  if (path === contactPath) return words.contact;
  return words.portfolio;
}

function header(language, base, path, project) {
  const words = languages[language];
  const { title, subtitle, quote } = words.header;
  const heading = [
    title && `<span class="header-title"${editable(sharedFile(language), ['header', 'title'], title)}>${escape(title)}</span>`,
    subtitle && `<p class="header-subtitle"${editable(sharedFile(language), ['header', 'subtitle'], subtitle)}>${escape(subtitle)}</p>`,
    quote && `<blockquote class="header-quote"${editable(sharedFile(language), ['header', 'quote'], quote)}>${escape(quote)}</blockquote>`,
  ].filter(Boolean).join('');
  const avatar = showHeaderAvatar
    ? `<img${editableImage(profile.avatar)} class="header-avatar" data-scaling="${profile.scaling}" src="${base}${escape(profile.avatar)}" width="36" height="36" alt="${title ? '' : escape(words.name)}">`
    : '';
  const copy = heading ? `<div class="header-copy">${heading}</div>` : '';
  const isContact = path === contactPath;
  const headingLabel = project ? projectTitle(project, language) : escape(pageHeading(language, path));
  const contactHref = `${base}${contactPath}`;
  const identityLabel = escape(`${words.aboutMe} · ${words.name}`);
  const filters = path ? '' : projectFilters(language);
  const localizedLinks = Object.keys(languages).map((locale) => {
    const label = locale === 'en' ? 'English' : 'Magyar';
    const current = locale === language ? ' aria-pressed="true"' : ' aria-pressed="false"';
    return `<button type="button" data-language="${locale}" lang="${locale}" aria-label="${label}"${current}>${locale.toUpperCase()}</button>`;
  }).join('');

  return `<header class="site-header">
    <div class="header-inner${path ? ' subpage-header' : ''}${project ? ' project-page-header' : ''}">
${path ? `      ${projectsLink(language, base)}
      <span class="header-title">${headingLabel}</span>` : avatar || copy ? `      <a class="header-identity" href="${base}${aboutPath}" aria-label="${identityLabel}">${avatar}${copy}</a>` : ''}
${filters ? `      ${filters}\n` : ''}      <nav class="header-nav" aria-label="${escape(words.navigation)}">
${isContact ? '' : `        <a href="${contactHref}"${path ? '' : ' data-contact-link'}>${escape(words.contact)}</a>\n`}        <div class="language-switch" role="group" aria-label="${escape(words.language)}">${localizedLinks}</div>
      </nav>
    </div>
  </header>`;
}

function projectMetadata(project, language, display, context) {
  const values = ['category', 'status']
    .filter((field) => display[field] && project[field][language] !== null)
    .map((field) => {
      const label = languages[language].labels[field];
      return `<span><strong>${escape(label)}:</strong> <span class="${context}-${field}">${escape(project[field][language])}</span></span>`;
    }).join('');
  return values ? `        <div class="${context}-metadata">${values}</div>
` : '';
}

function projectUrlText(url) {
  return url.replace(/^https:\/\//i, '').replace(/\/+$/, '');
}

function projectUrl(url, id) {
  return `<a class="project-url" id="${escape(id)}" href="${escape(url)}" target="_blank" rel="noopener">${escape(projectUrlText(url))}</a>`;
}

function projectCard(project, language, base) {
  const name = projectTitle(project, language);
  const featured = project.featured ? ' project-card-featured' : '';
  const badge = project.featured ? `      <span class="featured-badge">${escape(languages[language].featured)}</span>\n` : '';
  const artwork = project.artworkPosition === 'none' ? '' : `      ${projectArt(project, language, base, true)}\n`;
  const filterAttributes = Object.keys(headerFilters)
    .filter((field) => headerFilters[field] && project[field][language] !== null)
    .map((field) => ` data-${field}="${escape(project[field][language])}"`).join('');
  const metadata = projectMetadata(project, language, {
    category: project.categoryDisplay === 'on',
    status: project.statusDisplay === 'on',
  }, 'card');
  const urlId = `card-url-${project.projectId}`;
  const url = project.displayUrl ? `
    ${projectUrl(project.url, urlId)}` : '';
  return `<article class="project-card${featured} card-size-${project.cardSize} artwork-${project.artworkPosition}" data-project="${project.projectId}" data-initial-position="${project.initialPosition}"${filterAttributes}>
    <div class="card-main">
      <div class="card-content">
${badge}        <h3><a class="project-detail-link" href="${project.projectId}/" aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight"${editable(projectFile(project, language), ['project-title'], project.title[language])}>${name}</a></h3>
${metadata}      </div>
      <div class="card-body">
${artwork}        <div class="card-summary"${editable(projectFile(project, language), ['card', 'summary'], copyText(project.summary, language), 'copy')}>${paragraph(project.summary, language)}</div>
      </div>
    </div>${url}
    ${projectBookTemplate(project, language)}
  </article>`;
}

function homePage(language, base) {
  const words = languages[language];
  const orderedProjects = projects.toSorted((a, b) => Number(b.featured) - Number(a.featured));
  return `<main id="content" class="container dashboard" tabindex="-1">
    <section class="project-grid" id="projects" aria-label="${escape(words.projects)}" data-initial-card-loading="${escape(initialCardLoading)}"
      data-project-card-opening-animation="${escape(JSON.stringify(projectCardOpeningAnimation))}">
      ${orderedProjects.map((project) => projectCard(project, language, base)).join('\n      ')}
    </section>
    <p class="filter-empty" role="status">${escape(words.noFilteredProjects)}</p>
    <div class="project-layout-menu" role="menu" aria-label="${escape(words.projects)}" hidden>
      <button type="button" role="menuitem" data-project-layout="spread">${escape(words.spreadCards)}</button>
      <button type="button" role="menuitem" data-project-layout="stacked">${escape(words.stacked)}</button>
      <button type="button" role="menuitem" data-project-layout="circle">${escape(words.circle)}</button>
      <button type="button" role="menuitem" data-project-layout="reset">${escape(words.resetPositions)}</button>
    </div>
    ${pageTemplate('contact-page-content', pageCopy(language, '../', contactPath))}
  </main>`;
}

function projectsLink(language, base) {
  return `<a class="back-link" href="${base}"><span aria-hidden="true">←</span>${escape(languages[language].allProjects)}</a>`;
}

function detailSection(section, language, base, project) {
  const { layout, title, images, alt, text, scaling } = section;
  const file = projectFile(project, language);
  const field = ['page', 'sections', section.id];
  const altField = section.hasImage[language] ? { file, field: [...field, 'alt'], value: alt[language] ?? '' } : undefined;
  const image = `<img${editableImage(images[language], null, altField)} src="${base}${escape(images[language])}" alt="${escape(alt[language] ?? '')}" loading="lazy">`;
  const artwork = layout === 'text-only' ? '' : `
        <div class="detail-section-art" data-scaling="${section.phone ? 'auto' : scaling[language]}">${phoneScreen(image, section.phone, language)}</div>`;
  return `<section class="detail-section layout-${layout}">
      <h2${editable(file, [...field, 'title'], title[language])}>${escape(title[language])}</h2>
      <div class="detail-section-body">
        <div class="detail-section-copy"${editable(file, [...field, 'text'], text[language], 'paragraphs')}>${paragraph(text, language)}</div>${artwork}
      </div>
    </section>`;
}

function detailMetadata(project, language) {
  return projectMetadata(project, language, {
    category: projectPage.showCategory,
    status: projectPage.showStatus,
  }, 'detail');
}

function detailContent(language, base, project) {
  const words = languages[language];
  const summary = projectPage.showSummary ? `        <div${editable(projectFile(project, language), ['card', 'summary'], copyText(project.summary, language), 'copy')}>${paragraph(project.summary, language, 'intro-copy')}</div>
` : '';
  const urlLabel = project.urlType === 'link' ? projectUrlText(project.url) : words.open;
  return `
    <h1 class="detail-title"${editable(projectFile(project, language), ['project-title'], project.title[language])}>${projectTitle(project, language)}</h1>
    <div class="detail-hero">
      <div class="detail-intro">
${detailMetadata(project, language)}        <section class="project-description" aria-labelledby="about-heading">
          <h2 id="about-heading">${escape(words.about)}</h2>
          <div${editable(projectFile(project, language), ['page', 'description'], copyText(project.description, language), 'paragraphs')}>${paragraph(project.description, language)}</div>
        </section>
${summary}        <a class="primary-button" href="${escape(project.url)}"><span class="icon-link" aria-hidden="true"></span><span>${escape(urlLabel)}</span></a>
      </div>
      ${projectArt(project, language, base)}
    </div>
    ${project.sections.map((section) => detailSection(section, language, base, project)).join('\n    ')}`;
}

function detailPage(language, base, project) {
  return `<main id="content" class="container detail-page" tabindex="-1">${project.detail ? composedDetail(project, language, base, detailMetadata(project, language)) : detailContent(language, base, project)}
  </main>`;
}

function standalonePage(language, base, path) {
  if (path === aboutPath) return aboutPage(language, base);
  if (path === contactPath) return contactPage(language, base);
  return homePage(language, base);
}

function pageCopy(language, base, path, project) {
  const words = languages[language];
  const title = project ? `${project.title[language]} · ${words.name}` : `${words.name} · ${pageHeading(language, path)}`;
  const description = (project ? plainText(copyText(project.summary, language)) : words.meta)
    .replace(/\s+/g, ' ').trim();
  const body = `<a class="skip-link" href="#content">${escape(words.skip)}</a>
  ${header(language, base, path, project)}
  ${project ? detailPage(language, base, project) : standalonePage(language, base, path)}`;
  return { title, description, body };
}

function projectBookTemplate(project, language) {
  const path = `${project.projectId}/`;
  return pageTemplate('project-book-content', pageCopy(language, '../', path, project));
}

function pageTemplate(className, page) {
  return `<template class="${className}" data-title="${escape(page.title)}" data-description="${escape(page.description)}">
    ${page.body}
    </template>`;
}

async function writePage(path = '', project) {
  const base = '../'.repeat(path.split('/').filter(Boolean).length) || './';
  const english = pageCopy('en', base, path, project);
  const hungarian = pageCopy('hu', base, path, project);
  const output = new URL(`${path}index.html`, outputRoot);
  await mkdir(new URL('./', output), { recursive: true });
  await writeFile(output, `<!doctype html>
<html lang="en" prefix="og: https://ogp.me/ns#"${photoStyles ? ` style="${escape(photoStyles)}"` : ''}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escape(english.description)}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escape(english.title)}">
  <meta property="og:description" content="${escape(english.description)}">
  <meta property="og:url" content="${escape(new URL(path, socialPreview.siteUrl).href)}">
  <meta property="og:image" content="${escape(socialImageUrl)}">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="${escape(socialPreview.width)}">
  <meta property="og:image:height" content="${escape(socialPreview.height)}">
  <meta property="og:image:alt" content="${escape(socialPreview.alt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#080b16">
  <title>${escape(english.title)}</title>
  <link rel="icon" href="${base}${escape(profile.avatar)}" type="image/webp">
  <link rel="stylesheet" href="${base}src/css/portfolio.css">
  <link rel="stylesheet" href="${base}src/css/phone-screen.css">${path ? '' : `
  <link rel="stylesheet" href="${base}src/css/project-layout.css">`}
${(!path || project?.detail) ? `  <link rel="stylesheet" href="${base}src/css/project-detail.css">
  <script src="${base}src/js/project-detail.js" defer></script>
` : ''}  <link id="mobile-styles" rel="stylesheet" href="${base}src/css/mobile.css" media="${mobileMedia}">
${path ? '' : `  <link rel="stylesheet" href="${base}src/css/card-artwork.css">
`}  <script src="${base}src/js/galaxy.js" defer></script>
${path && !project ? '' : `  <script src="${base}src/js/project-book.js" defer></script>
`}${path ? '' : `  <script src="${base}src/js/project-layout.js" defer></script>
  <script src="${base}src/js/dashboard.js" defer></script>
  <script src="${base}src/js/project-filters.js" defer></script>`}
  <script src="${base}src/js/language.js" defer></script>
  <script type="module" src="${base}src/js/editor.js" data-portfolio-editor="${escape(JSON.stringify({
    ...editorSettings, endpoint: editorEndpoint, revision: process.env.GITHUB_SHA ?? '', base,
  }))}"></script>
</head>
<body>
  <canvas class="galaxy-map" data-starfield="${escape(JSON.stringify(starfield))}" aria-hidden="true"></canvas>
  ${english.body}
  <template id="hungarian-page" data-title="${escape(hungarian.title)}" data-description="${escape(hungarian.description)}">
    ${hungarian.body}
  </template>
</body>
</html>
`);
}

await rm(outputRoot, { recursive: true, force: true });
await mkdir(new URL('src/js/', outputRoot), { recursive: true });
const scripts = await readdir(new URL('./js/', import.meta.url));
await Promise.all([
  copyFile(new URL('./.nojekyll', import.meta.url), new URL('.nojekyll', outputRoot)),
  ...projects.map(({ projectId }) => cp(
    new URL(`../projects/${projectId}/assets/`, import.meta.url),
    new URL(`assets/projects/${projectId}/`, outputRoot),
    { recursive: true },
  )),
  ...['assets', 'css'].map((directory) => (
    cp(new URL(`./${directory}/`, import.meta.url), new URL(`src/${directory}/`, outputRoot), { recursive: true })
  )),
  ...scripts.filter((script) => script.endsWith('.js')).map((script) => (
    copyFile(new URL(`./js/${script}`, import.meta.url), new URL(`src/js/${script}`, outputRoot))
  )),
]);
async function writeProject(project) {
  const { projectId } = project;
  const legacy = new URL(`projects/${projectId}/`, outputRoot);
  const destination = `../../${projectId}/`;
  await Promise.all([writePage(`${projectId}/`, project), mkdir(legacy, { recursive: true })]);
  await writeFile(new URL('index.html', legacy), `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta http-equiv="refresh" content="0; url=${destination}">
  <link rel="canonical" href="${escape(new URL(`${projectId}/`, socialPreview.siteUrl).href)}">
  <title>${projectTitle(project, 'en')}</title>
</head>
<body><a href="${destination}">${projectTitle(project, 'en')}</a></body>
</html>
`);
}

await Promise.all([writePage(), writePage(contactPath), writePage(aboutPath), ...projects.map(writeProject)]);
