import { readFile } from 'node:fs/promises';
import { languages, profile } from '../js/load.mjs';
import { escape, paragraph } from './html.mjs';

import { editable, editableImage } from '../editor/fields.mjs';

export const aboutPath = 'about/';

const sections = Object.fromEntries(await Promise.all(Object.keys(languages).map(async (language) => {
  const file = new URL(`../../content/about/${language}.json`, import.meta.url);
  return [language, JSON.parse(await readFile(file, 'utf8'))];
})));

export function aboutPage(language, base) {
  const words = languages[language];
  const file = `content/about/${language}.json`;
  return `<main id="content" class="container about-page" tabindex="-1">
    <article class="profile-panel">
      <h1 class="detail-title">${escape(words.aboutMe)}</h1>
      <img${editableImage(profile.avatar)} class="about-portrait" src="${base}${escape(profile.avatar)}" width="900" height="1200" alt="${escape(words.name)}">
      ${sections[language].map(({ title, paragraphs }, index) => `<section class="about-section">
        <h2${editable(file, [index, 'title'], title)}>${escape(title)}</h2>
        <div${editable(file, [index, 'paragraphs'], paragraphs, 'paragraphs')}>${paragraph({ [language]: paragraphs }, language)}</div>
      </section>`).join('\n      ')}
    </article>
  </main>`;
}
