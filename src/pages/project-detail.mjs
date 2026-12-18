import { escape, paragraph } from './html.mjs';

const controls = {
  en: { enlarge: 'Enlarge image', close: 'Close image', play: 'Play preview' },
  hu: { enlarge: 'Kép nagyítása', close: 'Kép bezárása', play: 'Előnézet lejátszása' },
};

function figure(media, language, base, eager = false, sources = []) {
  const { image, width, height, alt, caption } = media[language];
  const { enlarge, play } = controls[language];
  const url = escape(base + image);
  const dimensions = `width="${width}" height="${height}"`;
  const video = sources.length ? `
    <video hidden muted playsinline loop controls preload="none" poster="${url}" ${dimensions} aria-label="${escape(play)}">
      ${sources.map((source) => `<source src="${escape(base + source.url)}" type="${source.type}">`).join('')}
    </video>
    <button class="primary-button detail-video-play" type="button" hidden>${escape(play)}</button>` : '';
  return `<figure class="detail-media">
    <a class="detail-media-link" href="${url}" aria-label="${escape(`${enlarge} · ${alt}`)}">
      <img src="${url}" ${dimensions} alt="${escape(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}></a>${video}
    ${caption ? `<figcaption>${escape(caption)}</figcaption>` : ''}
  </figure>`;
}

export function composedDetail(project, language, base, metadata) {
  const { orientation, poster, videoSources, labels } = project.detail;
  const { introTitle, liveLabel } = labels[language];
  const close = escape(controls[language].close);
  const liveLink = `<a class="primary-button" href="${escape(project.url)}"><span class="icon-link" aria-hidden="true"></span><span>${escape(liveLabel)}</span></a>`;
  return `<div class="detail-composed">
    <div class="detail-hero detail-hero-${orientation}">
      <div class="detail-intro">
        <h1 class="detail-title">${escape(project.title[language])}</h1>
        ${metadata}<section class="project-description">
          <h2>${escape(introTitle)}</h2>
          ${paragraph(project.description, language)}
        </section>
        ${liveLink}
      </div>
      ${figure(poster, language, base, true, videoSources)}
    </div>
    ${project.sections.map((section) => `<section class="detail-section layout-${section.layout}">
      <h2>${escape(section.title[language])}</h2>
      <div class="detail-section-body">
        <div class="detail-section-copy">
          ${paragraph(section.text, language)}
          ${section.supportingMedia ? figure(section.supportingMedia, language, base) : ''}
          ${section.showLiveLink ? liveLink : ''}
        </div>
        ${section.media ? figure(section.media, language, base) : ''}
      </div>
    </section>`).join('\n')}
    <dialog class="detail-image-dialog" aria-label="${escape(controls[language].enlarge)}">
      <form method="dialog"><button class="primary-button" autofocus>${close}</button></form>
      <img alt="">
    </dialog>
  </div>`;
}
