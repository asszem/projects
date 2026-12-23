import { copyText, escape, paragraph } from './html.mjs';

import { editable, editableImage, projectFile } from '../editor/fields.mjs';

const controls = {
  en: { enlarge: 'Enlarge image', close: 'Close image', play: 'Play preview' },
  hu: { enlarge: 'Kép nagyítása', close: 'Kép bezárása', play: 'Előnézet lejátszása' },
};

function figure(media, language, base, eager = false, sources = []) {
  const { image, width, height, alt, caption, presentationImage, source: { file, field } } = media[language];
  const presentation = sources.length ? null : presentationImage;
  const display = presentation ?? { image, width, height };
  const { enlarge, play } = controls[language];
  const url = escape(base + image);
  const altField = { file, field: [...field, 'alt'], value: alt };
  const dimensions = `width="${width}" height="${height}"`;
  const video = sources.length ? `
    <video hidden muted playsinline loop controls preload="none" poster="${url}" ${dimensions} aria-label="${escape(play)}">
      ${sources.map((source) => `<source src="${escape(base + source.url)}" type="${source.type}">`).join('')}
    </video>` : '';
  const playButton = sources.length ? `<button class="primary-button detail-video-play" type="button" hidden>${escape(play)}</button>` : '';
  const imageLink = `<a class="detail-media-link" href="${url}" aria-label="${escape(`${enlarge} · ${alt}`)}">
      <img${editableImage(display.image, null, altField)} src="${escape(base + display.image)}" width="${display.width}" height="${display.height}" alt="${escape(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}></a>`;
  return `<figure class="detail-media">
    ${presentation ? `<div class="phone-screen-presentation">${imageLink}</div>` : imageLink}${video}${playButton}
    ${caption ? `<figcaption${editable(file, [...field, 'caption'], caption)}>${escape(caption)}</figcaption>` : ''}
  </figure>`;
}

function detailSection(section, language, base, liveLink) {
  const { title, text, source } = section.content[language];
  return `<section class="detail-section layout-${section.layout}">
      <h2 data-editor-id="${escape(section.id)}"${editable(source.file, [...source.field, 'title'], title)}>${escape(title)}</h2>
      <div class="detail-section-body">
        <div class="detail-section-copy">
          <div${editable(source.file, [...source.field, 'text'], text, 'paragraphs')}>${paragraph({ [language]: text }, language)}</div>
          ${section.supportingMedia ? figure(section.supportingMedia, language, base) : ''}
          ${section.showLiveLink ? liveLink : ''}
        </div>
        ${section.media ? figure(section.media, language, base) : ''}
      </div>
    </section>`;
}

export function composedDetail(project, language, base, metadata) {
  const { orientation, poster, videoSources, labels } = project.detail;
  const { introTitle, liveLabel } = labels[language];
  const file = projectFile(project, language);
  const close = escape(controls[language].close);
  const liveLink = `<a class="primary-button" href="${escape(project.url)}"><span class="icon-link" aria-hidden="true"></span><span>${escape(liveLabel)}</span></a>`;
  return `<div class="detail-composed">
    <div class="detail-hero detail-hero-${orientation}">
      <div class="detail-intro">
        <h1 class="detail-title" data-editor-id="${escape(project.projectId)}"${editable(file, ['project-title'], project.title[language])}>${escape(project.title[language])}</h1>
        ${metadata}<section class="project-description">
          <h2${editable(file, ['page', 'introTitle'], introTitle)}>${escape(introTitle)}</h2>
          <div${editable(file, ['page', 'description'], copyText(project.description, language), 'paragraphs')}>${paragraph(project.description, language)}</div>
        </section>
        ${liveLink}
      </div>
      ${figure(poster, language, base, true, videoSources)}
    </div>
    ${project.sections.map((section) => detailSection(section, language, base, liveLink)).join('\n')}
    <dialog class="detail-image-dialog" aria-label="${escape(controls[language].enlarge)}">
      <form method="dialog"><button class="primary-button" autofocus>${close}</button></form>
      <img alt="">
    </dialog>
  </div>`;
}
