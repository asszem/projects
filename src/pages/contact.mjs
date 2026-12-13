import { languages, profile } from '../js/load.mjs';
import { escape, paragraph } from './html.mjs';

export const contactPath = 'contact/';

export function contactPage(language, base) {
  const words = languages[language];
  return `<main id="content" class="container contact-page" tabindex="-1">
    <section class="profile-panel" aria-labelledby="intro-heading">
      <img class="profile-avatar" data-scaling="${profile.scaling}" src="${base}${escape(profile.avatar)}" width="144" height="144" alt="${escape(words.name)}">
      <div class="profile-copy">
        <h1 id="intro-heading">${escape(words.name)}</h1>
        <p class="profile-role">${escape(words.role)}</p>
        ${paragraph(profile.intro, language, 'profile-intro')}
        <a class="profile-email" id="contact" href="mailto:${escape(profile.email)}">${escape(profile.email)}</a>
      </div>
      <ul class="social-links">
        ${profile.socials.map(({ name, url, icon, scaling = 'auto' }) => `<li><a href="${escape(url)}" aria-label="${escape(name)}" title="${escape(name)}"><img data-scaling="${scaling}" src="${base}${escape(icon)}" width="17" height="17" alt=""></a></li>`).join('\n        ')}
      </ul>
    </section>
  </main>`;
}
