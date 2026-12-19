import { collectAdditions, RequestError } from './changes.mjs';

export async function github(token, path, options = {}) {
  const response = await fetch(`https://api.github.com/${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...options.headers,
    },
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    if (response.status === 401) throw new RequestError('Your GitHub authorization expired. Sign in again.', 401);
    if (response.status === 403) throw new RequestError('GitHub denied access to this repository.', 403);
    if (response.status === 404) throw new RequestError('GitHub could not find the requested repository file or workflow.', 404);
    throw new RequestError('GitHub could not complete the request.', 502);
  }
  return response;
}

const sha = /^[a-f0-9]{40}$/;

export async function publish(token, repository, branch, { revision, changes }) {
  if (typeof revision !== 'string' || !sha.test(revision)) throw new RequestError('Reload the deployed site before publishing.');
  const latest = async () => {
    const response = await github(token, `repos/${repository}/git/ref/heads/${encodeURIComponent(branch)}`);
    return (await response.json()).object.sha;
  };
  const conflict = () => new RequestError('The repository changed. Copy your drafts before reloading the latest deployment.', 409);
  if (await latest() !== revision) throw conflict();

  const content = (path, options) => github(token,
    `repos/${repository}/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${revision}`, options);
  const additions = await collectAdditions(changes, async (path) => (
    await content(path, { headers: { Accept: 'application/vnd.github.raw+json' } })
  ).text(), async (path) => {
    const file = await (await content(path, { headers: { Accept: 'application/vnd.github.object+json' } })).json();
    if (file.type !== 'file') throw new RequestError('The source image is missing.');
  });
  const result = await (await github(token, 'graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: 'mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid url } } }',
      variables: { input: {
        branch: { repositoryNameWithOwner: repository, branchName: branch },
        expectedHeadOid: revision,
        message: { headline: 'content: update portfolio from site editor' },
        fileChanges: { additions },
      } },
    }),
  })).json();
  const commit = result.data?.createCommitOnBranch?.commit;
  if (commit) return commit;
  if (await latest() !== revision) throw conflict();
  throw new RequestError('GitHub rejected the commit. Check the app’s Contents permission and branch rules.', 422);
}

export async function deployment(token, repository, revision) {
  if (typeof revision !== 'string' || !sha.test(revision)) throw new RequestError('Invalid deployment revision.');
  const response = await github(token, `repos/${repository}/actions/workflows/pages.yml/runs?head_sha=${revision}&event=push&per_page=1`);
  const run = (await response.json()).workflow_runs[0];
  return { status: run?.status ?? 'waiting', conclusion: run?.conclusion ?? null, url: run?.html_url ?? null };
}
