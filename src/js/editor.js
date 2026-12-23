import { copyBlocks } from './copy-blocks.mjs';

const script = document.querySelector('[data-portfolio-editor]');
const settings = JSON.parse(script.dataset.portfolioEditor);
const service = settings.endpoint ? new URL(settings.endpoint).origin : '';
const base = new URL(settings.base, location.href);
const drafts = new Map();
const originals = new WeakMap();
let active = false;
let session;
let popup;
let frame;
let locked = false;
let published;
let overlay;
let toolbar;
let dialog;
let status;
let publishButton;
let discardButton;
let signInButton;
let openerButton;
const markers = new Map();

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(text, action) {
  const node = element('button', text);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

const keyOf = ({ file, field = [] }) => JSON.stringify([file, field]);
const targets = () => document.querySelectorAll('[data-edit-field]');
const descriptor = (node) => JSON.parse(node.dataset.editField);
const original = (node) => {
  if (!originals.has(node)) {
    originals.set(node, {
      nodes: [...node.childNodes],
      src: node.getAttribute('src'),
      alt: node.getAttribute('alt'),
      sources: [...(node.closest('picture')?.querySelectorAll('source') ?? [])]
        .map((source) => [source, source.getAttribute('srcset')]),
    });
  }
  return originals.get(node);
};

function appendEmphasis(node, text) {
  const emphasis = /(?<!\*)(\*\*?)(?![\s*])([^*\r\n]*?[^*\s])\1(?!\*)/g;
  let start = 0;
  for (const match of text.matchAll(emphasis)) {
    node.append(text.slice(start, match.index), element(match[1] === '**' ? 'strong' : 'em', match[2]));
    start = match.index + match[0].length;
  }
  node.append(text.slice(start));
}

function renderDraft(node, field, draft) {
  const before = original(node);
  if (field.kind === 'image') {
    node.src = draft?.preview ?? before.src;
    for (const [source, srcset] of before.sources) {
      source.srcset = draft?.mobilePreview ?? srcset;
    }
    const alt = field.alt && drafts.get(keyOf(field.alt));
    node.alt = alt?.value ?? before.alt ?? '';
    return;
  }
  if (!draft) return node.replaceChildren(...before.nodes);
  if (field.kind === 'text') {
    node.textContent = draft.value;
    return;
  }
  const originalBlock = before.nodes.find((child) => ['P', 'UL'].includes(child.nodeName));
  const className = [...(originalBlock?.classList ?? [])].filter((name) => name !== 'copy-list').join(' ');
  node.replaceChildren(...copyBlocks(draft.value).map(({ tag, lines }) => {
    const block = element(tag, '', className);
    if (tag === 'ul') block.classList.add('copy-list');
    for (const [index, line] of lines.entries()) {
      if (tag === 'ul') {
        const item = element('li');
        appendEmphasis(item, line);
        block.append(item);
      } else {
        if (index) block.append(element('br'));
        appendEmphasis(block, line);
      }
    }
    return block;
  }));
}

function refresh() {
  for (const node of targets()) {
    const field = descriptor(node);
    const draft = drafts.get(keyOf(field));
    if (draft || originals.has(node) || (field.alt && drafts.has(keyOf(field.alt)))) renderDraft(node, field, draft);
  }
  const count = drafts.size;
  if (!locked && !published) status.textContent = count ? `${count} pending edit${count === 1 ? '' : 's'}` : 'Edit mode';
  publishButton.disabled = locked || Boolean(published) || !count || !service || !/^[a-f0-9]{40}$/.test(settings.revision);
  signInButton.hidden = !service || Boolean(session) || Boolean(published);
  discardButton.disabled = locked || Boolean(published) || !count;
}

function release(draft) {
  if (draft?.preview) URL.revokeObjectURL(draft.preview);
  if (draft?.mobilePreview) URL.revokeObjectURL(draft.mobilePreview);
}

function discard() {
  if (!confirm('Discard all pending edits?')) return;
  for (const draft of drafts.values()) release(draft);
  drafts.clear();
  refresh();
}

function markerPosition(rect, occupied) {
  const size = 32;
  const gap = 4;
  const left = Math.min(innerWidth - size, Math.max(rect.left, 2));
  const top = Math.min(innerHeight - size, Math.max(rect.top, 2));
  const overlaps = (x, y) => occupied.some((area) => (
    x < area.right + gap && x + size + gap > area.left &&
    y < area.bottom + gap && y + size + gap > area.top
  ));
  for (const y of [top, top - size - gap, top + size + gap]) {
    if (y < 0 || y + size > innerHeight) continue;
    for (const x of [left, left + size + gap, left - size - gap, left + 2 * (size + gap)]) {
      if (x >= 0 && x + size <= innerWidth && !overlaps(x, y)) return [x, y];
    }
  }
}

function trackMarkers() {
  if (!active) return;
  const seen = new Set();
  const occupied = [toolbar.getBoundingClientRect()];
  for (const node of targets()) {
    const rect = node.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.bottom < 0 || rect.top >= innerHeight ||
        rect.right < 0 || rect.left >= innerWidth || getComputedStyle(node).visibility !== 'visible') continue;
    const visible = document.elementsFromPoint(
      Math.min(innerWidth - 1, Math.max(0, rect.left + rect.width / 2)),
      Math.min(innerHeight - 1, Math.max(0, rect.top + rect.height / 2)),
    ).find((hit) => !hit.closest('.portfolio-editor-ui'));
    if (!visible || !node.contains(visible)) continue;
    const position = markerPosition(rect, occupied);
    if (!position) continue;
    const [left, top] = position;
    occupied.push({ left, top, right: left + 32, bottom: top + 32 });
    seen.add(node);
    let marker = markers.get(node);
    if (!marker) {
      const field = descriptor(node);
      const label = field.kind === 'image' ? 'Replace image' : `Edit ${field.field.at(-1)}`;
      marker = button('✎', () => edit(node, field, marker));
      marker.title = label;
      marker.setAttribute('aria-label', label);
      overlay.append(marker);
      markers.set(node, marker);
    }
    marker.style.transform = `translate(${left}px, ${top}px)`;
    marker.disabled = locked || Boolean(published);
  }
  for (const [node, marker] of markers) {
    if (!seen.has(node) && document.activeElement !== marker) {
      marker.remove();
      markers.delete(node);
    }
  }
  frame = requestAnimationFrame(trackMarkers);
}

function inputLabel(text, input) {
  const label = element('label', text);
  label.append(input);
  return label;
}

async function edit(node, field, marker) {
  if (dialog.open || locked || published) return;
  openerButton = marker;
  const image = field.kind === 'image';
  const form = element('form');
  const heading = element('h2', image ? 'Replace image' : `Edit ${field.field.at(-1)}`);
  heading.id = 'portfolio-editor-heading';
  const error = element('p');
  error.role = 'alert';
  const save = element('button', 'Apply to preview');
  const cancel = button('Cancel', () => dialog.close());
  const current = drafts.get(keyOf(field));
  let input;
  let alt;
  let previewUrl;
  if (image) {
    const preview = element('img');
    preview.src = node.currentSrc || node.src;
    preview.alt = 'Replacement preview';
    input = element('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp,image/gif';
    input.required = !current && !field.alt;
    input.addEventListener('change', () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = input.files[0] ? URL.createObjectURL(input.files[0]) : '';
      preview.src = previewUrl || node.currentSrc || node.src;
    });
    if (field.alt) {
      alt = element('input');
      alt.value = drafts.get(keyOf(field.alt))?.value ?? field.alt.value;
      alt.maxLength = settings.maxTextLength;
    }
    form.append(heading, preview, inputLabel('Upload replacement', input));
    if (alt) form.append(inputLabel('Alternative text', alt));
    form.append(element('p', 'Replaces every use of this image. Uploads are fitted to the current frame.'));
  } else {
    input = element(field.kind === 'text' ? 'input' : 'textarea');
    input.required = true;
    input.maxLength = settings.maxTextLength;
    input.value = [].concat(current?.value ?? field.value).join('\n\n');
    if (input.tagName === 'TEXTAREA') input.rows = 8;
    const language = field.file.endsWith('/hu.json') || field.field.at(-2) === 'hu' ? 'Magyar' : 'English';
    form.append(heading, inputLabel(language, input));
    if (field.kind === 'paragraphs') form.append(element('p', 'Use a blank line between paragraphs.'));
  }
  const actions = element('div', '', 'portfolio-editor-actions');
  actions.append(cancel, save);
  form.append(error, actions);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    save.disabled = true;
    cancel.disabled = true;
    try {
      if (image) {
        if (alt && alt.value !== field.alt.value && !alt.value.trim()) throw new Error('Enter alternative text.');
        if (input.files[0]) {
          const { prepareImage } = await import('./editor-images.js');
          const source = new URL(original(node).src, document.baseURI).href;
          const images = await prepareImage(input.files[0], field.file, field.value, source, base, settings.maxImageBytes);
          release(current);
          drafts.set(keyOf(field), {
            images: images.map(({ file, contents }) => ({ file, contents })),
            preview: URL.createObjectURL(images[0].blob),
            mobilePreview: images[1] ? URL.createObjectURL(images[1].blob) : null,
          });
        }
        if (alt && alt.value.trim()) {
          if (alt.value.trim() === field.alt.value) drafts.delete(keyOf(field.alt));
          else drafts.set(keyOf(field.alt), { ...field.alt, value: alt.value.trim() });
        }
      } else {
        const text = input.value.trim();
        if (!text) throw new Error('Enter some text.');
        const value = field.kind === 'paragraphs' ? text.split(/\r?\n\s*\r?\n/).map((part) => part.trim()).filter(Boolean) : text;
        if (JSON.stringify(value) === JSON.stringify(field.value)) drafts.delete(keyOf(field));
        else drafts.set(keyOf(field), { file: field.file, field: field.field, value });
      }
      dialog.close();
      refresh();
    } catch (problem) {
      error.textContent = problem.message;
    } finally {
      save.disabled = false;
      cancel.disabled = false;
    }
  });
  dialog.addEventListener('close', () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    openerButton?.focus();
  }, { once: true });
  dialog.replaceChildren(form);
  dialog.showModal();
  input.focus();
}

async function api(path, body) {
  const headers = { Authorization: `Bearer ${session}` };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${service}${path}`, {
    headers,
    method: body === undefined ? 'GET' : 'POST',
    body,
    signal: AbortSignal.timeout(60000),
  });
  const result = await response.json();
  if (response.status === 401) session = null;
  if (!response.ok) throw new Error(result.error);
  return result;
}

function login() {
  if (popup && !popup.closed) return popup.focus();
  popup = window.open(`${service}/auth/login`, 'portfolio-editor-sign-in', 'popup,width=600,height=720');
  if (!popup) status.textContent = 'Allow pop-ups to sign in, then try again.';
  else status.textContent = 'Finish signing in with GitHub.';
}

async function trackDeployment() {
  const commit = element('a', 'View commit');
  commit.href = published.url;
  commit.target = '_blank';
  commit.rel = 'noopener';
  toolbar.append(commit);
  for (let attempt = 0; attempt < 60; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    let run;
    try {
      run = await api(`/deployment?revision=${published.oid}`);
    } catch {
      status.textContent = 'Changes saved. Deployment status is unavailable.';
      return;
    }
    if (run.status !== 'completed') continue;
    status.textContent = run.conclusion === 'success' ? 'Published. Reload to edit again.' : `Deployment ended with status ${run.conclusion}.`;
    if (run.url) commit.href = run.url;
    commit.textContent = 'View deployment';
    return;
  }
  status.textContent = 'Changes saved. Check GitHub for deployment status.';
}

async function saveDrafts() {
  if (!session) return login();
  if (!confirm('Publish these changes to the site?')) return;
  const changes = new Map();
  for (const draft of drafts.values()) {
    for (const update of draft.images ?? [draft]) changes.set(keyOf(update), update);
  }
  const body = JSON.stringify({ revision: settings.revision, changes: [...changes.values()] });
  if (changes.size > settings.maxChanges || new Blob([body]).size > settings.maxRequestBytes) {
    status.textContent = 'Too many changes for one publish. Reduce the size of the draft.';
    return;
  }
  locked = true;
  refresh();
  status.textContent = 'Saving changes…';
  let message;
  try {
    published = await api('/publish', body);
    message = 'Changes saved. Waiting for GitHub Pages…';
    void trackDeployment();
  } catch (error) {
    message = error instanceof TypeError ?
      'Could not reach the local editor. Check that it is running and allow local network access in your browser.' :
      error.message;
  } finally {
    locked = false;
    refresh();
    status.textContent = message;
  }
}

function toggleMode(signIn = true) {
  if (!overlay) {
    const stylesheet = element('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = new URL('src/css/editor.css', base);
    document.head.append(stylesheet);
    overlay = element('div', '', 'portfolio-editor-ui portfolio-editor-markers');
    toolbar = element('div', '', 'portfolio-editor-ui portfolio-editor-toolbar');
    toolbar.role = 'region';
    toolbar.setAttribute('aria-label', 'Portfolio editor');
    status = element('span');
    status.role = 'status';
    publishButton = button('Publish', saveDrafts);
    discardButton = button('Discard edits', discard);
    signInButton = button('Sign in with GitHub', login);
    toolbar.append(status, signInButton, publishButton, discardButton, button('Exit edit mode', () => toggleMode()));
    dialog = element('dialog', '', 'portfolio-editor-ui portfolio-editor-dialog');
    dialog.setAttribute('aria-labelledby', 'portfolio-editor-heading');
    dialog.addEventListener('cancel', (event) => {
      if (dialog.querySelector('button[type="button"]:disabled')) event.preventDefault();
    });
    document.body.append(overlay, toolbar, dialog);
  }
  active = !active;
  overlay.hidden = toolbar.hidden = !active;
  if (active) {
    refresh();
    trackMarkers();
    if (!service) status.textContent = 'Preview mode. Publishing service is unconfigured.';
    else if (!settings.revision) status.textContent = 'Preview mode. Publish from the deployed site.';
    else if (signIn && !session && !published) login();
  } else {
    cancelAnimationFrame(frame);
    for (const marker of markers.values()) marker.remove();
    markers.clear();
  }
}

window.addEventListener('message', (event) => {
  if (event.origin !== service || !popup || event.source !== popup || event.data?.type !== 'portfolio-editor-login') return;
  popup = null;
  if (typeof event.data.session === 'string') {
    session = event.data.session;
    refresh();
  } else status.textContent = event.data.error || 'Could not sign in.';
});

const { triggerSequence } = settings;
let recentKeys = '';

window.addEventListener('keydown', (event) => {
  const target = event.target;
  const typing = target instanceof HTMLElement &&
    (target.isContentEditable || target.closest('input, textarea, select'));
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey ||
      event.metaKey || typing || dialog?.open || !/^[a-z]$/i.test(event.key)) {
    recentKeys = '';
    return;
  }
  if (event.repeat) return;
  recentKeys = (recentKeys + event.key.toLowerCase()).slice(-triggerSequence.length);
  if (recentKeys === triggerSequence) {
    recentKeys = '';
    event.preventDefault();
    toggleMode();
  }
});

window.addEventListener('blur', () => { recentKeys = ''; });

document.addEventListener('portfolio:languagechange', () => {
  if (active || drafts.size) refresh();
});
window.addEventListener('beforeunload', (event) => {
  if (drafts.size && !published) event.preventDefault();
});

if (new URLSearchParams(location.search).has('edit')) toggleMode(false);
