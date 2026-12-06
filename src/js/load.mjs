import { access, readdir, readFile } from 'node:fs/promises';

async function readJson(path) {
  try {
    return JSON.parse(await readFile(new URL(`../../${path}`, import.meta.url), 'utf8'));
  } catch (error) {
    throw new Error(`${path}: ${error.message}`, { cause: error });
  }
}

function requireValue(condition, path, expected) {
  if (!condition) throw new Error(`${path}: expected ${expected}`);
}

function validateText(value, path) {
  requireValue(typeof value === 'string' && value.trim(), path, 'non-empty text');
}

function validateParagraphs(value, path) {
  requireValue(Array.isArray(value) && value.length, path, 'an array of paragraphs');
  value.forEach((text, index) => validateText(text, `${path}[${index}]`));
}

function validateUrl(value, path) {
  validateText(value, path);
  const url = URL.canParse(value) && new URL(value);
  requireValue(url && ['https:', 'http:'].includes(url.protocol), path, 'an HTTP or HTTPS URL');
}

const labels = ['featured', 'portfolio', 'projects', 'noFilteredProjects', 'allProjects', 'open', 'about', 'contact', 'navigation', 'language', 'skip',
  'spreadCards', 'stacked', 'circle', 'resetPositions'];
const [profileCard, catalog, placeholders, headerSettings, mainPageSettings, projectPageSettings, en, hu] = await Promise.all(
  ['configuration/profile-card.json', 'configuration/project-cards.json', 'configuration/placeholders.json',
    'configuration/header.json', 'configuration/main-page.json', 'configuration/project-pages.json', 'content/en.json', 'content/hu.json'].map(readJson),
);
const locales = { en, hu };

export const initialCardLoading = mainPageSettings?.initialCardLoading;
requireValue(
  ['Circle', 'Spread', 'Stacked', 'Initial'].includes(initialCardLoading),
  'configuration/main-page.json → initialCardLoading', 'Circle, Spread, Stacked, or Initial',
);

for (const setting of ['showCategory', 'showStatus', 'showSummary']) {
  requireValue(typeof projectPageSettings?.[setting] === 'boolean', `configuration/project-pages.json → ${setting}`, 'true or false');
}
export const projectPage = projectPageSettings;

function localizedCopy(path, fields, fallback, validate) {
  for (const [locale, value] of Object.entries(fields)) {
    if (value !== null) validate(value, `content/${locale}.json → ${path}`);
  }
  return { ...fields, la: fallback };
}

validateText(profileCard.email, 'configuration/profile-card.json → email');
validateText(profileCard.avatar, 'configuration/profile-card.json → avatar');
requireValue(Array.isArray(profileCard.socials), 'configuration/profile-card.json → socials', 'an array');
for (const [index, social] of profileCard.socials.entries()) {
  const path = `configuration/profile-card.json → socials[${index}]`;
  validateText(social?.name, `${path}.name`);
  validateUrl(social?.url, `${path}.url`);
  validateText(social?.icon, `${path}.icon`);
}

validateText(placeholders.intro, 'configuration/placeholders.json → intro');
validateText(placeholders.summary, 'configuration/placeholders.json → summary');
validateParagraphs(placeholders.description, 'configuration/placeholders.json → description');
const sectionLayouts = ['image-left', 'image-right', 'stacked', 'text-only'];
for (const layout of sectionLayouts) {
  for (const locale of Object.keys(locales)) {
    const path = `configuration/placeholders.json → sections.${layout}.${locale}`;
    const section = placeholders.sections?.[layout]?.[locale];
    validateText(section?.title, `${path}.title`);
    validateParagraphs(section?.text, `${path}.text`);
  }
}

const headerFields = { title: 'showTitle', subtitle: 'showSubtitle', quote: 'showQuote' };
for (const setting of ['showAvatar', 'showCategoryFilter', 'showStatusFilter', ...Object.values(headerFields)]) {
  requireValue(typeof headerSettings?.[setting] === 'boolean', `configuration/header.json → ${setting}`, 'true or false');
}
export const showHeaderAvatar = headerSettings.showAvatar;
export const headerFilters = { category: headerSettings.showCategoryFilter, status: headerSettings.showStatusFilter };

export const languages = Object.fromEntries(Object.entries(locales).map(([locale, copy]) => {
  const file = `content/${locale}.json`;
  validateText(copy.profile?.name, `${file} → profile.name`);
  validateText(copy.profile?.role, `${file} → profile.role`);
  validateText(copy.meta, `${file} → meta`);
  for (const label of labels) validateText(copy.ui?.[label], `${file} → ui.${label}`);
  for (const label of ['category', 'status']) {
    validateText(copy.ui.labels?.[label], `${file} → ui.labels.${label}`);
  }
  const header = Object.fromEntries(Object.entries(headerFields).map(([field, setting]) => {
    const value = copy.header?.[field];
    if (value !== null) validateText(value, `${file} → header.${field}`);
    return [field, headerSettings[setting] ? value : null];
  }));
  return [locale, { ...copy.ui, header, name: copy.profile.name, role: copy.profile.role, meta: copy.meta }];
}));

export const profile = {
  ...profileCard,
  intro: localizedCopy('profile.intro', { en: en.profile.intro, hu: hu.profile.intro }, placeholders.intro, validateText),
};

const catalogPath = 'configuration/project-cards.json';
requireValue(Array.isArray(catalog), catalogPath, 'an array of projects');
const catalogIds = new Set();
for (const [index, project] of catalog.entries()) {
  const id = project?.['project-id'];
  requireValue(typeof id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) && !catalogIds.has(id), `${catalogPath} → [${index}].project-id`, 'a unique lowercase hyphen-separated project ID such as ma-megcsinalom');
  catalogIds.add(id);
}
for (const [locale, copy] of Object.entries(locales)) {
  const path = `content/${locale}.json → projects`;
  requireValue(copy.projects && typeof copy.projects === 'object' && !Array.isArray(copy.projects), path, 'an object keyed by project ID');
  for (const id of Object.keys(copy.projects)) {
    requireValue(catalogIds.has(id), `${path}.${id}`, 'a project ID from project-cards.json');
  }
}
const projectPagesPath = 'configuration/project-pages.json → projects';
requireValue(Array.isArray(projectPage.projects), projectPagesPath, 'an array of projects');
const projectPagesById = new Map();
for (const [index, project] of projectPage.projects.entries()) {
  const path = `${projectPagesPath}[${index}]`;
  const projectId = project?.['project-id'];
  requireValue(catalogIds.has(projectId) && !projectPagesById.has(projectId), `${path}.project-id`, 'a unique project ID from project-cards.json');
  const { urlType = 'button' } = project;
  requireValue(['button', 'link'].includes(urlType), `${path}.urlType`, 'button or link');
  requireValue(Array.isArray(project.sections), `${path}.sections`, 'an array of sections');
  const sectionIds = new Set();
  for (const [sectionIndex, section] of project.sections.entries()) {
    const sectionPath = `${path}.sections[${sectionIndex}]`;
    const id = section?.id;
    requireValue(typeof id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) && !sectionIds.has(id), `${sectionPath}.id`, 'a unique lowercase hyphen-separated ID');
    requireValue(sectionLayouts.includes(section.layout), `${sectionPath}.layout`, 'image-left, image-right, stacked, or text-only');
    sectionIds.add(id);
  }
  projectPagesById.set(projectId, { urlType, sections: project.sections });
}

async function validateImage(image, field, directory) {
  requireValue(
    typeof image === 'string' && image.startsWith(directory) &&
      /^[\w.-]+\.(?:png|jpe?g|webp|avif|svg)$/i.test(image.slice(directory.length)),
    field, `an image file in ${directory}`,
  );
  await access(new URL(`../../${image}`, import.meta.url)).catch((error) => {
    throw new Error(`${field}: ${error.message}`, { cause: error });
  });
}

async function loadSectionCopy(section, path, imageDirectory) {
  if (section == null) return {};
  requireValue(typeof section === 'object' && !Array.isArray(section), path, 'an object or null');
  if (section.image != null) await validateImage(section.image, `${path}.image`, imageDirectory);
  if (section.alt != null) requireValue(typeof section.alt === 'string', `${path}.alt`, 'text');
  if (section.title != null) validateText(section.title, `${path}.title`);
  if (section.text != null) validateParagraphs(section.text, `${path}.text`);
  return section;
}

const initialPositions = new Set();
const artworkExtension = /\.(?:png|jpe?g|webp|avif|svg|gif)$/i;

async function findCoverImage(directory) {
  const entries = await readdir(new URL(`../../${directory}/`, import.meta.url), { withFileTypes: true })
    .catch((error) => {
      throw new Error(`${directory}: ${error.message}`, { cause: error });
    });
  const filenames = entries
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.') && artworkExtension.test(entry.name))
    .map((entry) => entry.name)
    .sort();
  requireValue(filenames.length, directory, 'an image file');
  return `${directory}/${encodeURIComponent(filenames[0])}`;
}

export const projects = await Promise.all(catalog.map(async (project, index) => {
  const path = `${catalogPath} → [${index}]`;
  const projectId = project['project-id'];
  requireValue(
    Number.isInteger(project.initialPosition) && project.initialPosition >= 1 && project.initialPosition <= 9,
    `${path}.initialPosition`, 'an integer from 1 to 9',
  );
  requireValue(!initialPositions.has(project.initialPosition), `${path}.initialPosition`, 'a unique starting square');
  initialPositions.add(project.initialPosition);
  validateUrl(project.url, `${path}.url`);
  requireValue(typeof project.displayUrl === 'boolean', `${path}.displayUrl`, 'true or false');
  const { categoryDisplay = 'on', statusDisplay = 'on' } = project;
  requireValue(['on', 'off'].includes(categoryDisplay), `${path}.categoryDisplay`, 'on or off');
  requireValue(['on', 'off'].includes(statusDisplay), `${path}.statusDisplay`, 'on or off');
  requireValue(
    ['top', 'bottom', 'left', 'right', 'none'].includes(project.artworkPosition),
    `${path}.artworkPosition`, 'top, bottom, left, right, or none',
  );
  requireValue(typeof project.featured === 'boolean', `${path}.featured`, 'true or false');
  requireValue(
    ['small', 'medium', 'big', 'auto'].includes(project.cardSize),
    `${path}.cardSize`, 'small, medium, big, or auto',
  );
  const assetFolder = `assets/projects/${projectId}`;
  const coverImage = await findCoverImage(`${assetFolder}/cover-images`);
  const previewPath = `${assetFolder}/preview.webp`;
  const artworkPreview = await access(new URL(`../../${previewPath}`, import.meta.url)).then(
    () => previewPath,
    (error) => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    },
  );
  requireValue(Array.isArray(project.screenshots), `${path}.screenshots`, 'an array of screenshot paths');
  for (const [imageIndex, screenshot] of project.screenshots.entries()) {
    await validateImage(screenshot, `${path}.screenshots[${imageIndex}]`, `${assetFolder}/screenshots/`);
  }

  const copyPath = `projects.${projectId}`;
  const english = en.projects[projectId];
  const hungarian = hu.projects[projectId];
  validateText(english?.['project-title'], `content/en.json → ${copyPath}.project-title`);
  validateText(hungarian?.['project-title'], `content/hu.json → ${copyPath}.project-title`);

  const { urlType = 'button', sections: sectionSettings = [] } = projectPagesById.get(projectId) ?? {};
  const sections = await Promise.all(sectionSettings.map(async ({ id, layout }) => {
    const [enSection, huSection] = await Promise.all(Object.entries(locales).map(([locale, copy]) => (
      loadSectionCopy(copy.projects[projectId].page?.sections?.[id], `content/${locale}.json → ${copyPath}.page.sections.${id}`, `${assetFolder}/screenshots/`)
    )));
    const fallback = placeholders.sections[layout];
    return {
      layout,
      title: { en: enSection.title ?? fallback.en.title, hu: huSection.title ?? fallback.hu.title },
      images: { en: enSection.image ?? coverImage, hu: huSection.image ?? coverImage },
      alt: { en: enSection.alt, hu: huSection.alt },
      text: { en: enSection.text ?? fallback.en.text, hu: huSection.text ?? fallback.hu.text },
    };
  }));

  return {
    ...project,
    projectId,
    categoryDisplay,
    statusDisplay,
    coverImage,
    artworkPreview,
    urlType,
    sections,
    title: { en: english['project-title'], hu: hungarian['project-title'] },
    category: localizedCopy(`${copyPath}.category`, { en: english.category ?? null, hu: hungarian.category ?? null }, null, validateText),
    status: localizedCopy(`${copyPath}.status`, { en: english.status ?? null, hu: hungarian.status ?? null }, null, validateText),
    summary: localizedCopy(`${copyPath}.card.summary`, { en: english.card?.summary, hu: hungarian.card?.summary }, placeholders.summary, validateText),
    description: localizedCopy(`${copyPath}.page.description`, { en: english.page?.description, hu: hungarian.page?.description }, placeholders.description, validateParagraphs),
  };
}));
