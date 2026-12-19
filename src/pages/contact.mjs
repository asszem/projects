import { languages, profile } from '../js/load.mjs';
import { copyText, escape, paragraph } from './html.mjs';

import { editable, editableImage, sharedFile } from '../editor/fields.mjs';

export const contactPath = 'contact/';

export function contactPage(language, base) {
  const words = languages[language];
  const file = sharedFile(language);
  return `<main id="content" class="container contact-page" tabindex="-1">
    <section class="profile-panel" aria-labelledby="intro-heading">
      <img${editableImage(profile.avatar)} class="profile-avatar" data-scaling="${profile.scaling}" src="${base}${escape(profile.avatar)}" width="144" height="144" alt="${escape(words.name)}">
      <div class="profile-copy">
        <h1 id="intro-heading"${editable(file, ['profile', 'name'], words.name)}>${escape(words.name)}</h1>
        <p class="profile-role"${editable(file, ['profile', 'role'], words.role)}>${escape(words.role)}</p>
        <div${editable(file, ['profile', 'intro'], copyText(profile.intro, language), 'copy')}>${paragraph(profile.intro, language, 'profile-intro')}</div>
        <a class="profile-email" id="contact" href="mailto:${escape(profile.email)}">${escape(profile.email)}</a>
      </div>
      <ul class="social-links">
        ${profile.socials.map(({ name, url, icon, scaling = 'auto' }) => `<li><a href="${escape(url)}" aria-label="${escape(name)}" title="${escape(name)}"><img data-scaling="${scaling}" src="${base}${escape(icon)}" width="17" height="17" alt=""></a></li>`).join('\n        ')}
      </ul>
    </section>
  </main>`;
}
