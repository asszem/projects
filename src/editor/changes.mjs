import { readFile } from 'node:fs/promises';

export const limits = JSON.parse(await readFile(new URL('../../configuration/editor.json', import.meta.url)));
const slug = '[a-z0-9]+(?:-[a-z0-9]+)*';
const projectCopy = new RegExp(`^projects/${slug}/content/(en|hu)\\.json$`);
const projectPage = new RegExp(`^projects/${slug}/configuration/page\\.json$`);
const imagePath = new RegExp(`^projects/${slug}/assets/(?:(?:screenshots|cover-images)/(?:en/|hu/)?[\\w.-]+|preview)\\.(png|jpe?g|webp|gif)$`, 'i');

export class RequestError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function textKind(file, field) {
  const validPart = (part) => typeof part === 'string' && /^[\w-]+$/.test(part);
  if (!Array.isArray(field) || !field.length || field.length > 6) return;
  if (/^content\/about\/(en|hu)\.json$/.test(file)) {
    if (field.length === 2 && Number.isSafeInteger(field[0]) && field[0] >= 0) {
      if (field[1] === 'title') return 'text';
      if (field[1] === 'paragraphs') return 'paragraphs';
    }
    return;
  }
  if (!field.every(validPart)) return;
  const key = field.join('.');
  if (/^content\/(en|hu)\.json$/.test(file)) {
    if (/^(?:header\.(?:title|subtitle|quote)|profile\.(?:name|role|intro))$/.test(key)) return 'text';
  }
  if (projectCopy.test(file)) {
    if (/^(?:project-title|card\.summary|page\.introTitle|page\.sections\.[a-z0-9-]+\.(?:title|alt)|page\.media\.[a-z0-9-]+\.(?:alt|caption))$/.test(key)) return 'text';
    if (/^page\.(?:description|sections\.[a-z0-9-]+\.text)$/.test(key)) return 'paragraphs';
  }
  if (projectPage.test(file)) {
    if (/^sections\.(?:0|[1-9][0-9]*)\.content\.(en|hu)\.title$/.test(key)) return 'text';
    if (/^sections\.(?:0|[1-9][0-9]*)\.content\.(en|hu)\.text$/.test(key)) return 'paragraphs';
    if (/^(?:sections\.(?:0|[1-9][0-9]*)\.(?:media|supportingMedia)|hero\.poster)\.content\.(en|hu)\.(?:alt|caption)$/.test(key)) return 'text';
  }
}

function replaceText(document, parts, value) {
  const parent = parts.slice(0, -1).reduce((current, part) => {
    if (current && Object.hasOwn(current, part)) return current[part];
  }, document);
  if (!parent || typeof parent !== 'object') throw new RequestError('The source section has moved or is missing.');
  parent[parts.at(-1)] = value;
}

function imageFormat(file) {
  if (file === 'src/assets/ProfilPhotoAndras.webp') return 'webp';
  return file.match(imagePath)?.[1]?.toLowerCase();
}

function validImage(format, bytes) {
  switch (format) {
    case 'png': return bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
    case 'jpg':
    case 'jpeg': return bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'));
    case 'webp': return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
    case 'gif': return ['GIF87a', 'GIF89a'].includes(bytes.toString('ascii', 0, 6));
    default: return false;
  }
}

export async function collectAdditions(changes, readText, requireImage) {
  if (!Array.isArray(changes) || !changes.length || changes.length > limits.maxChanges) {
    throw new RequestError('Invalid number of edits.');
  }
  const sources = new Map();
  const images = new Map();
  const fields = new Set();
  for (const change of changes) {
    const { file, field, value, contents } = change ?? {};
    if (typeof file !== 'string') throw new RequestError('Invalid edit target.');
    if (contents !== undefined) {
      const format = imageFormat(file);
      if (!format || images.has(file) || typeof contents !== 'string' ||
          contents.length > Math.ceil(limits.maxImageBytes / 3) * 4) {
        throw new RequestError('Invalid image target or size.');
      }
      const bytes = Buffer.from(contents, 'base64');
      if (bytes.length > limits.maxImageBytes || bytes.toString('base64') !== contents || !validImage(format, bytes)) {
        throw new RequestError('The replacement image must match the existing file format.');
      }
      await requireImage(file);
      images.set(file, contents);
      continue;
    }
    const kind = textKind(file, field);
    const key = JSON.stringify([file, field]);
    const paragraphs = kind === 'paragraphs' ? value : [value];
    if (!['text', 'paragraphs'].includes(kind) || fields.has(key) || !Array.isArray(paragraphs) ||
        !paragraphs.length || !paragraphs.every((text) => typeof text === 'string' && text.trim()) ||
        paragraphs.join('\n\n').length > limits.maxTextLength) {
      throw new RequestError('Invalid text edit.');
    }
    if (!sources.has(file)) sources.set(file, JSON.parse(await readText(file)));
    replaceText(sources.get(file), field, value);
    fields.add(key);
  }
  return [
    ...Array.from(sources, ([path, data]) => ({ path, contents: Buffer.from(JSON.stringify(data, null, 2) + '\n').toString('base64') })),
    ...Array.from(images, ([path, contents]) => ({ path, contents })),
  ];
}
