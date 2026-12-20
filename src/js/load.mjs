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
  return { urlType, hero: project.hero, media: project.media, sections: project.sections, image: project.image, scaling: imageScaling(project.scaling, `${path}scaling`) };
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

async function loadDetailMedia(hero, media, sections, copies, pageFile, projectDirectory, publicAsset) {
  if (hero === undefined) return null;
  const path = `${pageFile} → `;
  requireValue(['portrait', 'landscape'].includes(hero?.orientation), `${path}hero.orientation`, 'portrait or landscape');
  requireValue(media && typeof media === 'object' && !Array.isArray(media), `${path}media`, 'a media map');
  const images = new Map(await Promise.all(Object.entries(media).map(async ([id, item]) => {
    const field = `${path}media.${id}`;
    await validateImage(item?.image, `${field}.image`, projectDirectory);
    const presentations = item.presentationImages ?? {};
    requireValue(presentations && typeof presentations === 'object' && !Array.isArray(presentations),
      `${field}.presentationImages`, 'a map of phone views to presentation images');
    for (const [view, presentation] of Object.entries(presentations)) {
      requireValue(presentationViews.includes(view), `${field}.presentationImages.${view}`, 'a configured phone view');
      const presentationPath = `${field}.presentationImages.${view}`;
      await validateImage(presentation?.image, `${presentationPath}.image`, projectDirectory);
      requireValue([presentation.width, presentation.height].every((value) => Number.isInteger(value) && value > 0),
        presentationPath, 'positive integer image dimensions');
    }
    const presentation = presentations[item.phoneView ?? 'left-edge'];
    requireValue(!Object.keys(presentations).length || presentation,
      `${field}.phoneView`, 'a view with a presentation image');
    for (const dimension of ['width', 'height']) {
      requireValue(Number.isInteger(item[dimension]) && item[dimension] > 0, `${field}.${dimension}`, 'a positive integer');
    }
    const localized = Object.fromEntries(await Promise.all(Object.entries(copies).map(async ([locale, copy]) => {
      const words = copy.page?.media?.[id];
      validateText(words?.alt, `${field}.${locale}.alt`);
      if (words.caption !== undefined) validateText(words.caption, `${field}.${locale}.caption`);
      const image = await localizedImage(item.image, locale, projectDirectory, publicAsset);
      const hasVariant = image !== publicAsset(item.image);
      const width = hasVariant ? words.width ?? item.width : item.width;
      const height = hasVariant ? words.height ?? item.height : item.height;
      requireValue([width, height].every((value) => Number.isInteger(value) && value > 0),
        `${field}.${locale}`, 'positive integer image dimensions');
      const presentationImage = presentation && {
        ...presentation, image: await localizedImage(presentation.image, locale, projectDirectory, publicAsset),
      };
      return [locale, { ...words, image, width, height, presentationImage }];
    })));
    return [id, { ...localized, id }];
  })));
  const resolve = (id, field) => {
    requireValue(images.has(id), `${path}${field}`, 'a declared media ID');
    return images.get(id);
  };
  const poster = resolve(hero.poster, 'hero.poster');
  requireValue([poster.en, poster.hu].every(({ width, height }) => hero.orientation === (height > width ? 'portrait' : 'landscape')),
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
  for (const [locale, copy] of Object.entries(copies)) {
    validateText(copy.page?.introTitle, `${pageFile} → ${locale} introTitle`);
    validateText(copy.page?.liveLabel, `${pageFile} → ${locale} liveLabel`);
    for (const { id } of sections) {
      validateText(copy.page?.sections?.[id]?.title, `${pageFile} → ${locale} sections.${id}.title`);
      validateParagraphs(copy.page?.sections?.[id]?.text, `${pageFile} → ${locale} sections.${id}.text`);
    }
  }
  return {
    orientation: hero.orientation,
    poster,
    videoSources,
    labels: Object.fromEntries(Object.entries(copies).map(([locale, { page }]) => (
      [locale, { introTitle: page.introTitle, liveLabel: page.liveLabel }]
    ))),
    sections: sections.map(({ id, media, supportingMedia, layout, showLiveLink }) => {
      requireValue(showLiveLink === undefined || typeof showLiveLink === 'boolean',
        `${path}sections.${id}.showLiveLink`, 'a boolean');
      requireValue((layout === 'text-only') === (media === undefined) && (media !== undefined || supportingMedia === undefined),
        `${path}sections.${id}.media`, 'a primary image for media layouts and no images for text-only layouts');
      return {
        media: media === undefined ? null : resolve(media, `sections.${id}.media`),
        supportingMedia: supportingMedia === undefined ? null : resolve(supportingMedia, `sections.${id}.supportingMedia`),
        showLiveLink,
      };
    }),
  };
}

async function loadSectionCopy(section, path, projectDirectory) {
  if (section == null) return {};
  requireValue(typeof section === 'object' && !Array.isArray(section), path, 'an object or null');
  if (section.image != null) await validateImage(section.image, `${path}.image`, projectDirectory);
  imageScaling(section.scaling, `${path}.scaling`);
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
  return encodeURIComponent(filenames[0]);
}

export const projects = await Promise.all(projectOrder.map(async (projectId) => {
  const projectDirectory = `projects/${projectId}`;
  const cardFile = `${projectDirectory}/configuration/card.json`;
  const path = `${cardFile} → `;
  const copyDirectory = `${projectDirectory}/content`;
  const pageFile = `${projectDirectory}/configuration/page.json`;
  const [project, { urlType, sections: sectionSettings, image: heroImagePath, scaling: pageScaling, hero, media }, english, hungarian] = await Promise.all([
    readJson(cardFile),
    loadProjectPage(pageFile),
    readJson(`${copyDirectory}/en.json`),
    readJson(`${copyDirectory}/hu.json`),
  ]);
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

  const detail = await loadDetailMedia(hero, media, sectionSettings, { en: english, hu: hungarian }, pageFile, projectDirectory, publicAsset);
  const sections = await Promise.all(sectionSettings.map(async (section, index) => {
    const { id, layout } = section;
    const [enSection, huSection] = await Promise.all(Object.entries({ en: english, hu: hungarian }).map(([locale, copy]) => (
      loadSectionCopy(copy.page?.sections?.[id], `${copyDirectory}/${locale}.json → page.sections.${id}`, projectDirectory)
    )));
    const fallback = placeholders.sections[layout];
    return {
      layout,
      ...detail?.sections[index],
      id,
      title: { en: enSection.title ?? fallback.en.title, hu: huSection.title ?? fallback.hu.title },
      images: {
        en: enSection.image ? await localizedImage(enSection.image, 'en', projectDirectory, publicAsset) : coverImage.en,
        hu: huSection.image ? await localizedImage(huSection.image, 'hu', projectDirectory, publicAsset) : coverImage.hu,
      },
      alt: { en: enSection.alt, hu: huSection.alt },
      hasImage: { en: Boolean(enSection.image), hu: Boolean(huSection.image) },
      scaling: {
        en: enSection.scaling ?? (enSection.image ? 'auto' : pageScaling),
        hu: huSection.scaling ?? (huSection.image ? 'auto' : pageScaling),
      },
      text: { en: enSection.text ?? fallback.en.text, hu: huSection.text ?? fallback.hu.text },
    };
  }));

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
