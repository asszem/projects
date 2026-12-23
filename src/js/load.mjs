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

function imageScaling(value = 'auto', path) {
  requireValue(value === 'auto' || value === 'off', path, 'auto or off');
  return value;
}

const labels = ['featured', 'portfolio', 'projects', 'noFilteredProjects', 'allProjects', 'open', 'about', 'aboutMe', 'contact', 'navigation', 'language', 'skip',
  'spreadCards', 'stacked', 'circle', 'resetPositions'];
const [profileCard, placeholders, headerSettings, mainPageSettings, projectPageSettings, en, hu] = await Promise.all(
  ['configuration/profile-card.json', 'configuration/placeholders.json',
    'configuration/header.json', 'configuration/main-page.json', 'configuration/project-pages.json', 'content/en.json', 'content/hu.json'].map(readJson),
);
const locales = { en, hu };

const sitePath = 'configuration/site.json';
const { roundedCornersForPhotos = true, photoCornerRadius } = await readJson(sitePath);
requireValue(typeof roundedCornersForPhotos === 'boolean', `${sitePath} → roundedCornersForPhotos`, 'true or false');
requireValue(photoCornerRadius && typeof photoCornerRadius === 'object' && !Array.isArray(photoCornerRadius), `${sitePath} → photoCornerRadius`, 'an object');
const { defaultRem, cardRem, avatarPercent, socialIconRem } = photoCornerRadius;
for (const [key, value] of Object.entries({ defaultRem, cardRem, avatarPercent, socialIconRem })) {
  requireValue(Number.isFinite(value) && value >= 0, `${sitePath} → photoCornerRadius.${key}`, 'a non-negative number');
}
export const photoRounding = { roundedCornersForPhotos, defaultRem, cardRem, avatarPercent, socialIconRem };

export const initialCardLoading = mainPageSettings?.initialCardLoading;
export const projectCardOpeningAnimation = mainPageSettings.projectCardOpeningAnimation;
for (const viewport of ['mobile', 'desktop']) {
  for (const stage of ['centerMs', 'turnMs', 'holdMs', 'expandMs']) {
    const duration = projectCardOpeningAnimation?.[viewport]?.[stage];
    const valid = Number.isFinite(duration) && (stage === 'holdMs' ? duration >= 0 : duration > 0);
    requireValue(valid, `configuration/main-page.json → projectCardOpeningAnimation.${viewport}.${stage}`,
      stage === 'holdMs' ? 'a non-negative duration in milliseconds' : 'a positive duration in milliseconds');
  }
}
requireValue(
  ['Circle', 'Spread', 'Stacked', 'Initial'].includes(initialCardLoading),
  'configuration/main-page.json → initialCardLoading', 'Circle, Spread, Stacked, or Initial',
);

for (const setting of ['showCategory', 'showStatus', 'showSummary']) {
  requireValue(typeof projectPageSettings?.[setting] === 'boolean', `configuration/project-pages.json → ${setting}`, 'true or false');
}
export const projectPage = projectPageSettings;

function localizedCopy(path, fields, fallback, validate, directory = 'content') {
  for (const [locale, value] of Object.entries(fields)) {
    if (value !== null) validate(value, `${directory}/${locale}.json → ${path}`);
  }
  return { ...fields, la: fallback };
}

validateText(profileCard.email, 'configuration/profile-card.json → email');
validateText(profileCard.avatar, 'configuration/profile-card.json → avatar');
const avatarScaling = imageScaling(profileCard.scaling, 'configuration/profile-card.json → scaling');
requireValue(Array.isArray(profileCard.socials), 'configuration/profile-card.json → socials', 'an array');
for (const [index, social] of profileCard.socials.entries()) {
  const path = `configuration/profile-card.json → socials[${index}]`;
  validateText(social?.name, `${path}.name`);
  validateUrl(social?.url, `${path}.url`);
  validateText(social?.icon, `${path}.icon`);
  imageScaling(social?.scaling, `${path}.scaling`);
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
  scaling: avatarScaling,
  intro: localizedCopy('profile.intro', { en: en.profile.intro, hu: hu.profile.intro }, placeholders.intro, validateText),
};

const orderPath = 'configuration/main-page.json → projectOrder';
const { projectOrder } = mainPageSettings;
requireValue(Array.isArray(projectOrder), orderPath, 'an array of project IDs');
const projectIds = new Set(['about', 'contact', 'projects', 'assets', 'src']);
for (const [index, id] of projectOrder.entries()) {
  requireValue(typeof id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) && !projectIds.has(id), `${orderPath}[${index}]`, 'a unique lowercase hyphen-separated project ID such as ma-megcsinalom');
  projectIds.add(id);
}

async function loadProjectPage(file) {
  const project = await readJson(file);
  const path = `${file} → `;
  const { urlType = 'button' } = project;
  requireValue(['button', 'link'].includes(urlType), `${path}urlType`, 'button or link');
  requireValue(Array.isArray(project.sections), `${path}sections`, 'an array of sections');
  const sectionIds = new Set();
  for (const [sectionIndex, section] of project.sections.entries()) {
    const sectionPath = `${path}sections[${sectionIndex}]`;
    const id = section?.id;
    requireValue(typeof id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) && !sectionIds.has(id), `${sectionPath}.id`, 'a unique lowercase hyphen-separated ID');
    requireValue(sectionLayouts.includes(section.layout), `${sectionPath}.layout`, 'image-left, image-right, stacked, or text-only');
    sectionIds.add(id);
  }
  return { ...project, urlType, scaling: imageScaling(project.scaling, `${path}scaling`) };
}

const presentationViews = ['left-edge', 'right-edge', 'front'];

async function validateImage(image, field, projectDirectory, allowCover = false) {
  const directory = allowCover && typeof image === 'string' && image.startsWith('assets/cover-images/')
    ? 'assets/cover-images/' : 'assets/screenshots/';
  requireValue(
    typeof image === 'string' && image.startsWith(directory) &&
      /^[\w.-]+\.(?:png|jpe?g|webp|avif|svg|gif)$/i.test(image.slice(directory.length)),
    field, `an image file in ${directory}`,
  );
  await access(new URL(`../../${projectDirectory}/${image}`, import.meta.url)).catch((error) => {
    throw new Error(`${field}: ${error.message}`, { cause: error });
  });
}

async function localizedImage(image, locale, projectDirectory, publicAsset) {
  const slash = image.lastIndexOf('/');
  const candidate = `${image.slice(0, slash)}/${locale}/${image.slice(slash + 1)}`;
  try {
    await access(new URL(`../../${projectDirectory}/${candidate}`, import.meta.url));
    return publicAsset(candidate);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return publicAsset(image);
  }
}

function isRecord(value) {
  return value && typeof value === 'object' && !Array.isArray(value);
}

function localizedSources(file, field, content) {
  return Object.fromEntries(Object.keys(locales).map((locale) => (
    [locale, { file, field: [...field, locale], copy: content?.[locale] }]
  )));
}

function sourcePath({ file, field }) {
  return `${file} → ${field.join('.')}`;
}

async function loadComposedImage(item, field, sources, projectDirectory, publicAsset) {
  await validateImage(item?.image, `${field}.image`, projectDirectory);
  const presentations = item.presentationImages ?? {};
  requireValue(isRecord(presentations), `${field}.presentationImages`, 'a map of phone views to presentation images');
  for (const [view, presentation] of Object.entries(presentations)) {
    const path = `${field}.presentationImages.${view}`;
    requireValue(presentationViews.includes(view), path, 'a configured phone view');
    await validateImage(presentation?.image, `${path}.image`, projectDirectory);
    requireValue([presentation.width, presentation.height].every((value) => Number.isInteger(value) && value > 0),
      path, 'positive integer image dimensions');
  }
  const view = item.phoneView ?? 'left-edge';
  const presentation = Object.hasOwn(presentations, view) ? presentations[view] : null;
  requireValue(!Object.keys(presentations).length || presentation, `${field}.phoneView`, 'a view with a presentation image');
  for (const dimension of ['width', 'height']) {
    requireValue(Number.isInteger(item[dimension]) && item[dimension] > 0, `${field}.${dimension}`, 'a positive integer');
  }
  return Object.fromEntries(await Promise.all(Object.entries(sources).map(async ([locale, source]) => {
    const { copy } = source;
    const path = sourcePath(source);
    validateText(copy?.alt, `${path}.alt`);
    if (copy.caption !== undefined) validateText(copy.caption, `${path}.caption`);
    const image = await localizedImage(item.image, locale, projectDirectory, publicAsset);
    const hasVariant = image !== publicAsset(item.image);
    const width = hasVariant ? copy.width ?? item.width : item.width;
    const height = hasVariant ? copy.height ?? item.height : item.height;
    requireValue([width, height].every((value) => Number.isInteger(value) && value > 0), path, 'positive integer image dimensions');
    const presentationImage = presentation && {
      ...presentation, image: await localizedImage(presentation.image, locale, projectDirectory, publicAsset),
    };
    return [locale, { image, width, height, alt: copy.alt, caption: copy.caption, presentationImage, source }];
  })));
}

async function loadSimpleImage(media, sources, field, projectDirectory, publicAsset, coverImage, pageScaling) {
  if (media !== undefined) requireValue(isRecord(media), field, 'a media object');
  if (media?.image != null) await validateImage(media.image, `${field}.image`, projectDirectory);
  imageScaling(media?.scaling, `${field}.scaling`);
  return Object.fromEntries(await Promise.all(Object.entries(sources).map(async ([locale, source]) => {
    const copy = source.copy ?? {};
    const path = sourcePath(source);
    requireValue(isRecord(copy), path, 'an object or null');
    if (copy.image != null) await validateImage(copy.image, `${path}.image`, projectDirectory);
    const image = Object.hasOwn(copy, 'image') ? copy.image : media?.image;
    if (copy.alt != null) requireValue(typeof copy.alt === 'string', `${path}.alt`, 'text');
    const defaultScaling = media?.scaling ?? (image ? 'auto' : pageScaling);
    const scaling = copy.scaling === undefined ? defaultScaling : imageScaling(copy.scaling, `${path}.scaling`);
    const url = image ? await localizedImage(image, locale, projectDirectory, publicAsset) : coverImage[locale];
    return [locale, {
      image: url,
      alt: copy.alt,
      scaling,
      source: image && source.copy ? source : null,
    }];
  })));
}

async function loadProjectDetail(page, copies, pageFile, projectDirectory, publicAsset, coverImage) {
  const { hero, media, scaling } = page;
  const composed = hero !== undefined;
  const path = `${pageFile} → `;
  // Older project files keep section copy and media labels in the locale files.
  const legacySources = (field) => Object.fromEntries(Object.entries(copies).map(([locale, copy]) => (
    [locale, {
      file: `${projectDirectory}/content/${locale}.json`,
      field,
      copy: field.reduce((value, part) => value?.[part], copy),
    }]
  )));
  const inlineImage = (item, field) => (
    loadComposedImage(item, `${path}${field.join('.')}`, localizedSources(pageFile, [...field, 'content'], item?.content),
      projectDirectory, publicAsset)
  );

  const legacyMedia = new Map();
  if (composed && media !== undefined) {
    requireValue(isRecord(media), `${path}media`, 'a media map');
    await Promise.all(Object.entries(media).map(async ([id, item]) => {
      const field = ['page', 'media', id];
      legacyMedia.set(id, await loadComposedImage(item, `${path}media.${id}`, legacySources(field), projectDirectory, publicAsset));
    }));
  }
  const resolveImage = (item, field) => {
    if (typeof item !== 'string') return inlineImage(item, field);
    requireValue(legacyMedia.has(item), `${path}${field.join('.')}`, 'a declared media ID');
    return legacyMedia.get(item);
  };

  const sections = await Promise.all(page.sections.map(async (section, index) => {
    const { id, layout, showLiveLink } = section;
    const field = ['sections', String(index)];
    const sectionPath = `${path}${field.join('.')}`;
    const inline = section.content !== undefined || isRecord(section.media) || isRecord(section.supportingMedia);
    if (inline) requireValue(isRecord(section.content), `${sectionPath}.content`, 'an object with en and hu entries');
    const copySources = inline
      ? localizedSources(pageFile, [...field, 'content'], section.content)
      : legacySources(['page', 'sections', id]);
    const content = Object.fromEntries(Object.entries(copySources).map(([locale, source]) => {
      const { copy } = source;
      const location = sourcePath(source);
      if (inline || copy != null) requireValue(isRecord(copy), location, 'an object');
      if (composed || copy?.title != null) validateText(copy?.title, `${location}.title`);
      if (composed || copy?.text != null) validateParagraphs(copy?.text, `${location}.text`);
      const fallback = placeholders.sections[layout][locale];
      return [locale, { title: copy?.title ?? fallback.title, text: copy?.text ?? fallback.text, source }];
    }));

    if (!composed) {
      const mediaField = [...field, 'media'];
      const sources = inline ? localizedSources(pageFile, [...mediaField, 'content'], section.media?.content) : copySources;
      const images = await loadSimpleImage(section.media, sources, `${sectionPath}.media`, projectDirectory, publicAsset, coverImage, scaling);
      return { id, layout, content, images };
    }

    requireValue(showLiveLink === undefined || typeof showLiveLink === 'boolean', `${sectionPath}.showLiveLink`, 'a boolean');
    const hasMedia = section.media !== undefined;
    requireValue((layout === 'text-only') === !hasMedia && (hasMedia || section.supportingMedia === undefined),
      `${sectionPath}.media`, 'a primary image for media layouts and no images for text-only layouts');
    const [image, supportingMedia] = await Promise.all([
      hasMedia ? resolveImage(section.media, [...field, 'media']) : null,
      section.supportingMedia === undefined ? null : resolveImage(section.supportingMedia, [...field, 'supportingMedia']),
    ]);
    return { id, layout, content, media: image, supportingMedia, showLiveLink };
  }));

  if (!composed) return { sections, detail: null };
  requireValue(['portrait', 'landscape'].includes(hero?.orientation), `${path}hero.orientation`, 'portrait or landscape');
  const poster = typeof hero.poster === 'string'
    ? (media !== undefined ? legacyMedia.get(hero.poster) : sections.find(({ id }) => id === hero.poster)?.media)
    : await inlineImage(hero.poster, ['hero', 'poster']);
  requireValue(poster, `${path}hero.poster`, 'an image object or a section ID with a primary image');
  requireValue(Object.values(poster).every(({ width, height }) => hero.orientation === (height > width ? 'portrait' : 'landscape')),
    `${path}hero.poster`, 'an image matching the hero orientation');
  const sources = hero.videoSources ?? [];
  requireValue(Array.isArray(sources), `${path}hero.videoSources`, 'an array of video paths');
  const videoSources = await Promise.all(sources.map(async (source, index) => {
    const field = `${path}hero.videoSources[${index}]`;
    requireValue(typeof source === 'string' && /^assets\/(?:screenshots\/)?[\w.-]+\.(?:webm|mp4)$/i.test(source),
      field, 'a WebM or MP4 path under assets or assets/screenshots');
    await access(new URL(`../../${projectDirectory}/${source}`, import.meta.url)).catch((error) => {
      throw new Error(`${field}: ${error.message}`, { cause: error });
    });
    return { url: publicAsset(source), type: source.toLowerCase().endsWith('.webm') ? 'video/webm' : 'video/mp4' };
  }));
  const labels = Object.fromEntries(Object.entries(copies).map(([locale, { page }]) => {
    const file = `${projectDirectory}/content/${locale}.json`;
    validateText(page?.introTitle, `${file} → page.introTitle`);
    validateText(page?.liveLabel, `${file} → page.liveLabel`);
    return [locale, { introTitle: page.introTitle, liveLabel: page.liveLabel }];
  }));
  return { sections, detail: { orientation: hero.orientation, poster, videoSources, labels } };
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
  return encodeURIComponent(filenames[0]);
}

export const projects = await Promise.all(projectOrder.map(async (projectId) => {
  const projectDirectory = `projects/${projectId}`;
  const cardFile = `${projectDirectory}/configuration/card.json`;
  const path = `${cardFile} → `;
  const copyDirectory = `${projectDirectory}/content`;
  const pageFile = `${projectDirectory}/configuration/page.json`;
  const [project, page, english, hungarian] = await Promise.all([
    readJson(cardFile),
    loadProjectPage(pageFile),
    readJson(`${copyDirectory}/en.json`),
    readJson(`${copyDirectory}/hu.json`),
  ]);
  const { urlType, image: heroImagePath, scaling: pageScaling } = page;
  const scaling = imageScaling(project.scaling, `${path}scaling`);
  requireValue(
    Number.isInteger(project.initialPosition) && project.initialPosition >= 1 && project.initialPosition <= 9,
    `${path}initialPosition`, 'an integer from 1 to 9',
  );
  requireValue(!initialPositions.has(project.initialPosition), `${path}initialPosition`, 'a unique starting square');
  initialPositions.add(project.initialPosition);
  validateUrl(project.url, `${path}url`);
  requireValue(typeof project.displayUrl === 'boolean', `${path}displayUrl`, 'true or false');
  const { categoryDisplay = 'on', statusDisplay = 'on' } = project;
  requireValue(['on', 'off'].includes(categoryDisplay), `${path}categoryDisplay`, 'on or off');
  requireValue(['on', 'off'].includes(statusDisplay), `${path}statusDisplay`, 'on or off');
  requireValue(
    ['top', 'bottom', 'left', 'right', 'none'].includes(project.artworkPosition),
    `${path}artworkPosition`, 'top, bottom, left, right, or none',
  );
  requireValue(typeof project.featured === 'boolean', `${path}featured`, 'true or false');
  requireValue(
    ['small', 'medium', 'big', 'auto'].includes(project.cardSize),
    `${path}cardSize`, 'small, medium, big, or auto',
  );
  const assetDirectory = `${projectDirectory}/assets`;
  const publicAsset = (path) => `assets/projects/${projectId}/${path.slice('assets/'.length)}`;
  if (project.image !== undefined) await validateImage(project.image, `${path}image`, projectDirectory, true);
  if (heroImagePath !== undefined) await validateImage(heroImagePath, `${pageFile} → image`, projectDirectory, true);
  const coverPath = project.image ?? `assets/cover-images/${await findCoverImage(`${assetDirectory}/cover-images`)}`;
  const resolveArtwork = (image) => Promise.all(['en', 'hu'].map(async (locale) => (
    [locale, await localizedImage(image, locale, projectDirectory, publicAsset)]
  ))).then(Object.fromEntries);
  const coverImage = await resolveArtwork(coverPath);
  const heroImage = heroImagePath === undefined ? coverImage : await resolveArtwork(heroImagePath);
  const artworkPreview = await access(new URL(`../../${assetDirectory}/preview.webp`, import.meta.url)).then(
    () => publicAsset('assets/preview.webp'),
    (error) => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    },
  );
  requireValue(Array.isArray(project.screenshots), `${path}screenshots`, 'an array of screenshot paths');
  const screenshots = await Promise.all(project.screenshots.map(async (screenshot, index) => {
    const field = `${path}screenshots[${index}]`;
    const image = typeof screenshot === 'string' ? screenshot : screenshot?.image;
    await validateImage(image, field, projectDirectory);
    return { image: publicAsset(image), scaling: imageScaling(screenshot?.scaling, `${field}.scaling`) };
  }));

  validateText(english?.['project-title'], `${copyDirectory}/en.json → project-title`);
  validateText(hungarian?.['project-title'], `${copyDirectory}/hu.json → project-title`);

  const { detail, sections } = await loadProjectDetail(page, { en: english, hu: hungarian },
    pageFile, projectDirectory, publicAsset, coverImage);

  return {
    ...project,
    screenshots,
    scaling,
    pageScaling,
    projectId,
    categoryDisplay,
    statusDisplay,
    coverImage,
    heroImage,
    cardPreview: Object.fromEntries(Object.entries(coverImage).map(([locale, image]) => [
      locale, project.image === undefined && image === publicAsset(coverPath) ? artworkPreview : null,
    ])),
    heroPreview: Object.fromEntries(Object.entries(heroImage).map(([locale, image]) => [
      locale, heroImagePath === undefined && project.image === undefined && image === publicAsset(coverPath) ? artworkPreview : null,
    ])),
    urlType,
    detail,
    sections,
    title: { en: english['project-title'], hu: hungarian['project-title'] },
    category: localizedCopy('category', { en: english.category ?? null, hu: hungarian.category ?? null }, null, validateText, copyDirectory),
    status: localizedCopy('status', { en: english.status ?? null, hu: hungarian.status ?? null }, null, validateText, copyDirectory),
    summary: localizedCopy('card.summary', { en: english.card?.summary, hu: hungarian.card?.summary }, placeholders.summary, validateText, copyDirectory),
    description: localizedCopy('page.description', { en: english.page?.description, hu: hungarian.page?.description }, placeholders.description, validateParagraphs, copyDirectory),
  };
}));
