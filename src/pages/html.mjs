import { copyBlocks, withoutBulletMarker } from '../js/copy-blocks.mjs';

export const escape = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[character]));

export function copyText(copy, language) {
  return copy[language] ?? copy.la;
}

const emphasis = /(?<!\*)(\*\*?)(?![\s*])([^*\r\n]*?[^*\s])\1(?!\*)/g;

export function plainText(text) {
  return text.split(/\r?\n/).map(withoutBulletMarker).join('\n').replace(emphasis, '$2');
}

function formatText(text) {
  return escape(text).replace(emphasis, (_, marker, content) => {
    const tag = marker === '**' ? 'strong' : 'em';
    return `<${tag}>${content}</${tag}>`;
  }).replace(/\r?\n/g, '<br>');
}

export function paragraph(copy, language, className = '') {
  const latin = copy[language] == null ? ' lang="la"' : '';
  const classAttribute = className ? ` class="${escape(className)}"` : '';
  return copyBlocks(copyText(copy, language)).map(({ tag, lines }) => {
    const content = tag === 'ul'
      ? lines.map((line) => `<li>${formatText(line)}</li>`).join('')
      : formatText(lines.join('\n'));
    const listClass = tag === 'ul' ? ` class="copy-list${className ? ` ${escape(className)}` : ''}"` : classAttribute;
    return `<${tag}${latin}${listClass}>${content}</${tag}>`;
  }).join('\n');
}
