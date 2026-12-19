import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { collectAdditions } from '../src/editor/changes.mjs';
import { publish } from '../src/editor/github.mjs';
import { defaultEditorOrigin, editorOrigin } from '../src/editor/loopback.mjs';

const file = 'projects/hexcell/content/en.json';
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
  const section = ['page', 'sections', 'planning-board'];
  const original = JSON.parse(await readSource(file));
  const additions = await collectAdditions([
    { file, field: ['card', 'summary'], value: 'New summary' },
    { file, field: [...section, 'text'], value: ['First paragraph', 'Second paragraph'] },
    { file, field: [...section, 'alt'], value: 'The planning board' },
    { file: image, contents: (await readAsset(image)).toString('base64') },
  ], readSource, readAsset);
  assert.deepEqual(additions.map(({ path }) => path), [file, image]);
  const result = JSON.parse(Buffer.from(additions[0].contents, 'base64'));
  original.card.summary = 'New summary';
  original.page.sections['planning-board'].text = ['First paragraph', 'Second paragraph'];
  original.page.sections['planning-board'].alt = 'The planning board';
  assert.deepEqual(result, original);
});

test('rejects paths and field types outside the editor scope', async () => {
  const invalid = [
    { file: '.github/workflows/pages.yml', field: ['name'], value: 'Other workflow' },
    { file, field: ['page', 'sections', 'planning-board', 'image'], value: 'somewhere' },
    { file, field: ['page', 'sections', '__proto__', 'title'], value: 'Extra property' },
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
