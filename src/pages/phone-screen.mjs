import { escape } from './html.mjs';

export function phoneScreen(image, phone, language) {
  if (!phone) return image;
  const highlights = phone.highlights.map((highlight) => `<li>${escape(highlight[language])}</li>`).join('');
  return `<div class="phone-screen">
    <div class="phone-frame"><div class="phone-display">${image}</div></div>
    ${highlights ? `<ul class="phone-highlights">${highlights}</ul>` : ''}
  </div>`;
}
