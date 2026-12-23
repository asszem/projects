import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { collectAdditions } from '../src/editor/changes.mjs';
import { publish } from '../src/editor/github.mjs';
import { defaultEditorOrigin, editorOrigin } from '../src/editor/loopback.mjs';

const file = 'projects/hexcell/content/en.json';
const pageFile = 'projects/hexcell/configuration/page.json';
const composedPageFile = 'projects/ma-megcsinalom/configuration/page.json';
const image = 'projects/hexcell/assets/screenshots/planning-board-and-command-panels_sectionStacked.png';
const readSource = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const readAsset = (path) => readFile(new URL(`../${path}`, import.meta.url));

test('the editor endpoint must be an explicit IPv4 loopback origin', () => {
  assert.equal(editorOrigin(defaultEditorOrigin).port, '8787');
  assert.equal(editorOrigin('http://127.0.0.1:9000').port, '9000');
  for (const value of [
    'https://editor.example',
    'http://0.0.0.0:8787',
    'http://127.0.0.1',
    'http://127.0.0.1:8787/auth/callback',
  ]) {
    assert.throws(() => editorOrigin(value));
  }
});

test('combines edits to the same file and preserves unrelated fields', async () => {
  const section = ['sections', '0'];
  const original = JSON.parse(await readSource(pageFile));
  const additions = await collectAdditions([
    { file: pageFile, field: [...section, 'content', 'hu', 'title'], value: 'Új cím' },
    { file: pageFile, field: [...section, 'content', 'en', 'text'], value: ['First paragraph', 'Second paragraph'] },
    { file: pageFile, field: [...section, 'media', 'content', 'en', 'alt'], value: 'The planning board' },
    { file: image, contents: (await readAsset(image)).toString('base64') },
  ], readSource, readAsset);
  assert.deepEqual(additions.map(({ path }) => path), [pageFile, image]);
  const result = JSON.parse(Buffer.from(additions[0].contents, 'base64'));
  original.sections[0].content.hu.title = 'Új cím';
  original.sections[0].content.en.text = ['First paragraph', 'Second paragraph'];
  original.sections[0].media.content.en.alt = 'The planning board';
  assert.deepEqual(result, original);
});

test('edits the dedicated hero poster independently of section media', async () => {
  const original = JSON.parse(await readSource(composedPageFile));
  const history = original.sections.find(({ id }) => id === 'history').media;
  const hero = original.hero.poster;
  assert.notEqual(hero.image, history.image);
  for (const [view, presentation] of Object.entries(hero.presentationImages)) {
    assert.notEqual(presentation.image, history.presentationImages[view].image);
  }
  const lifecycleIndex = String(original.sections.findIndex(({ id }) => id === 'lifecycle'));
  const [addition] = await collectAdditions([
    { file: composedPageFile, field: ['hero', 'poster', 'content', 'en', 'alt'], value: 'History poster' },
    { file: composedPageFile, field: ['sections', lifecycleIndex, 'supportingMedia', 'content', 'hu', 'caption'], value: 'Feladatösszefoglaló' },
  ], readSource, readAsset);
  const result = JSON.parse(Buffer.from(addition.contents, 'base64'));
  original.hero.poster.content.en.alt = 'History poster';
  original.sections[lifecycleIndex].supportingMedia.content.hu.caption = 'Feladatösszefoglaló';
  assert.deepEqual(result, original);
});

test('rejects paths and field types outside the editor scope', async () => {
  const invalid = [
    { file: '.github/workflows/pages.yml', field: ['name'], value: 'Other workflow' },
    { file: pageFile, field: ['sections', '0', 'media', 'image'], value: 'somewhere' },
    { file: pageFile, field: ['sections', '__proto__', 'content', 'en', 'title'], value: 'Extra property' },
    { file: pageFile, field: ['sections', '1', 'content', 'en', 'title'], value: 'Missing section' },
    { file: pageFile, field: ['sections', '0', 'content', 'en', 'text'], value: 'This field requires paragraphs' },
    { file, field: ['page', 'description'], value: 'This field requires paragraphs' },
    { file, field: ['card', 'summary'], value: '  ' },
    { file: image, contents: Buffer.from('<svg></svg>').toString('base64') },
  ];
  for (const change of invalid) {
    await assert.rejects(collectAdditions([change], readSource, readAsset), { status: 400 });
  }
});

test('publishing uses the deployed revision and writes edits in one commit', async (context) => {
  const revision = 'a'.repeat(40);
  const updated = 'b'.repeat(40);
  let head = revision;
  const mutations = [];
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('git/ref/heads/main')) return Response.json({ object: { sha: head } });
    if (url.includes('/contents/')) return new Response(await readSource(file));
    assert.equal(url, 'https://api.github.com/graphql');
    mutations.push(JSON.parse(options.body).variables.input);
    head = updated;
    return Response.json({ data: { createCommitOnBranch: { commit: { oid: updated } } } });
  });
  const changes = [{ file, field: ['card', 'summary'], value: 'Updated synopsis' }];
  const commit = await publish('test-token', 'owner/repo', 'main', { revision, changes });
  assert.equal(commit.oid, updated);
  await assert.rejects(publish('test-token', 'owner/repo', 'main', { revision, changes }), { status: 409 });
  assert.equal(mutations.length, 1);
  assert.equal(mutations[0].expectedHeadOid, revision);
  assert.equal(mutations[0].branch.branchName, 'main');
  assert.equal(mutations[0].fileChanges.additions[0].path, file);
});
