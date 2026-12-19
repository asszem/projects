import { escape } from '../pages/html.mjs';

export const sharedFile = (language) => `content/${language}.json`;
export const projectFile = (project, language) => `projects/${project.projectId}/content/${language}.json`;

export function editable(file, field, value, kind = 'text', alt) {
  return ` data-edit-field="${escape(JSON.stringify({ file, field, value, kind, alt }))}"`;
}

function assetPath(url) {
  return decodeURIComponent(url).replace(/^assets\/projects\/([^/]+)\//, 'projects/$1/assets/');
}

export function editableImage(url, preview, alt) {
  if (!/\.(?:png|jpe?g|webp|gif)$/i.test(url)) return '';
  const variants = preview ? [{ file: assetPath(preview), url: preview }] : [];
  return editable(assetPath(url), [], variants, 'image', alt);
}
