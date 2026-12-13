export const escape = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[character]));

export function copyText(copy, language) {
  return copy[language] ?? copy.la;
}

const emphasis = /(?<!\*)(\*\*?)(?![\s*])([^*\r\n]*?[^*\s])\1(?!\*)/g;

export function plainText(text) {
  return text.replace(emphasis, '$2');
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
  return [].concat(copyText(copy, language))
    .flatMap((text) => text.split(/\r?\n(?:[^\S\r\n]*\r?\n)+/))
    .filter((text) => text.trim())
    .map((text) => `<p${latin}${classAttribute}>${formatText(text)}</p>`)
    .join('\n');
}
