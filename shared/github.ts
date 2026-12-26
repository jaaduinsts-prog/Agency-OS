import type { CommitEntry, GitHubUserProfile, RepoSummary } from './types';

const GITHUB_API_BASE = 'https://api.github.com';

export class GitHubApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
  }
}

export function slugifyRepoName(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function validateRepoName(name: string): string | null {
  const cleaned = name.trim();
  if (!cleaned) return 'Repository name is required.';
  if (cleaned.length > 100) return 'Repository name must be 100 characters or fewer.';
  if (!/^[a-zA-Z0-9._-]+$/.test(cleaned)) {
    return 'Use only letters, numbers, hyphens, dots, or underscores.';
  }
  if (cleaned === '.' || cleaned === '..' || cleaned.endsWith('.git')) {
    return 'Invalid repository name.';
  }
  return null;
}

export function validateDomain(raw: string): string | null {
  const cleaned = raw.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!cleaned) return 'Please enter a valid domain name (e.g., clientstudio.com).';
  if (cleaned.length > 253) return 'Domain name is too long.';
  const domainRegex = /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/;
  if (!domainRegex.test(cleaned)) {
    return 'Enter a valid hostname without paths or spaces (e.g., kabirassalon.com).';
  }
  return null;
}

export function normalizeDomain(raw: string): string {
  return raw.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
}

export function encodeBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function decodeBase64Utf8(b64: string): string {
  const clean = b64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildMaintenanceHtml(repoName: string, reason?: string): string {
  const safeName = escapeHtml(
    repoName
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase())
  );
  const noteText =
    reason && reason.trim().length > 0 && !/pay|bill|unpaid|overdue|invoice/i.test(reason)
      ? escapeHtml(reason.trim())
      : 'Our team is performing scheduled maintenance and updates. Please check back shortly.';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeName} — Temporarily Unavailable</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
    <style>
      body { font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif; }
    </style>
  </head>
  <body class="min-h-screen bg-[#0B0D12] text-[#F8FAFC] flex items-center justify-center p-6">
    <main class="w-full max-w-md rounded-2xl bg-[#151922] border border-white/10 p-8 text-center">
      <div class="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAB308]/10 border border-[#EAB308]/25">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#EAB308" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10"></circle>
          <polyline points="12 6 12 12 16 14"></polyline>
        </svg>
      </div>
      <p class="text-xs font-medium text-[#EAB308] tracking-wide mb-2">Scheduled Maintenance</p>
      <h1 class="text-2xl font-semibold tracking-tight text-white mb-3">${safeName}</h1>
      <p class="text-sm leading-relaxed text-slate-300 mb-6">${noteText}</p>
      <div class="h-px w-full bg-white/10 mb-5"></div>
      <p class="text-xs text-slate-400">Website temporarily unavailable. Service will resume shortly.</p>
    </main>
  </body>
</html>`;
}

export function computePagesUrl(owner: string, repo: string): string {
  if (repo.toLowerCase() === `${owner.toLowerCase()}.github.io`) {
    return `https://${owner}.github.io/`;
  }
  return `https://${owner}.github.io/${repo}/`;
}

async function githubFetch(
  token: string,
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  if (!token || !token.trim()) {
    throw new GitHubApiError(
      'GitHub Personal Access Token is not configured. Open Settings to connect your account.',
      401
    );
  }
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token.trim()}`,
    'X-GitHub-Api-Version': '2022-11-28',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (init.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${GITHUB_API_BASE}${path}`, {
    ...init,
    headers,
  });
  return res;
}

async function parseErrorMessage(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as {
      message?: string;
      errors?: Array<{ message?: string }>;
    };
    const base = data.message || `GitHub API error (${res.status})`;
    const detail = data.errors?.[0]?.message;
    return detail ? `${base}: ${detail}` : base;
  } catch {
    return `GitHub API error (${res.status} ${res.statusText})`;
  }
}

export async function testGitHubConnection(token: string): Promise<GitHubUserProfile> {
  const res = await githubFetch(token, '/user');
  if (!res.ok) {
    throw new GitHubApiError(await parseErrorMessage(res), res.status);
  }
  const scopeHeader = res.headers.get('x-oauth-scopes') || '';
  const scopes = scopeHeader
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const data = (await res.json()) as {
    login: string;
    name: string | null;
    avatar_url: string;
    public_repos: number;
    total_private_repos?: number;
  };
  return {
    login: data.login,
    name: data.name,
    avatar_url: data.avatar_url,
    public_repos: data.public_repos,
    total_private_repos: data.total_private_repos,
    scopes,
  };
}

interface RawGitHubRepo {
  id: number;
  name: string;
  full_name: string;
  owner: { login: string };
  description: string | null;
  private: boolean;
  html_url: string;
  homepage: string | null;
  has_pages: boolean;
  default_branch: string;
  topics?: string[];
  updated_at: string;
}

export async function listRepositories(token: string): Promise<RepoSummary[]> {
  const res = await githubFetch(token, '/user/repos?per_page=100&sort=updated');
  if (!res.ok) {
    throw new GitHubApiError(await parseErrorMessage(res), res.status);
  }
  const raw = (await res.json()) as RawGitHubRepo[];
  return raw.map((r) => {
    const topics = Array.isArray(r.topics) ? r.topics : [];
    const isClientSite = r.has_pages || topics.includes('client-site');
    const isPaused = topics.includes('paused');
    const pagesUrl = computePagesUrl(r.owner.login, r.name);
    return {
      id: r.id,
      name: r.name,
      full_name: r.full_name,
      owner: r.owner.login,
      description: r.description,
      private: r.private,
      html_url: r.html_url,
      homepage: r.homepage,
      has_pages: r.has_pages,
      default_branch: r.default_branch || 'main',
      topics,
      updated_at: r.updated_at,
      isClientSite,
      isPaused,
      pagesUrl,
      customDomain: null,
    };
  });
}

export async function getRepoMeta(
  token: string,
  owner: string,
  repo: string
): Promise<RepoSummary> {
  const res = await githubFetch(
    token,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
  );
  if (!res.ok) {
    throw new GitHubApiError(await parseErrorMessage(res), res.status);
  }
  const r = (await res.json()) as RawGitHubRepo;
  const topics = Array.isArray(r.topics) ? r.topics : [];
  return {
    id: r.id,
    name: r.name,
    full_name: r.full_name,
    owner: r.owner.login,
    description: r.description,
    private: r.private,
    html_url: r.html_url,
    homepage: r.homepage,
    has_pages: r.has_pages,
    default_branch: r.default_branch || 'main',
    topics,
    updated_at: r.updated_at,
    isClientSite: r.has_pages || topics.includes('client-site'),
    isPaused: topics.includes('paused'),
    pagesUrl: computePagesUrl(r.owner.login, r.name),
    customDomain: null,
  };
}

export async function getRepoFile(
  token: string,
  owner: string,
  repo: string,
  filePath: string,
  ref?: string
): Promise<{ content: string; sha: string }> {
  const encodedPath = filePath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const query = ref ? `?ref=${encodeURIComponent(ref)}` : '';
  const res = await githubFetch(
    token,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}${query}`
  );
  if (!res.ok) {
    throw new GitHubApiError(await parseErrorMessage(res), res.status);
  }
  const data = (await res.json()) as {
    content?: string;
    encoding?: string;
    sha: string;
    download_url?: string;
  };
  if (data.content && data.encoding === 'base64') {
    return { content: decodeBase64Utf8(data.content), sha: data.sha };
  }
  // Fallback for files > 1MB via git blob API
  const blobRes = await githubFetch(
    token,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/blobs/${encodeURIComponent(data.sha)}`
  );
  if (!blobRes.ok) {
    throw new GitHubApiError(await parseErrorMessage(blobRes), blobRes.status);
  }
  const blob = (await blobRes.json()) as { content: string; encoding: string };
  return { content: decodeBase64Utf8(blob.content), sha: data.sha };
}

export async function putRepoFile(
  token: string,
  owner: string,
  repo: string,
  filePath: string,
  content: string,
  message: string,
  sha?: string,
  branch?: string
): Promise<{ sha: string }> {
  const encodedPath = filePath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const payload: Record<string, unknown> = {
    message,
    content: encodeBase64Utf8(content),
  };
  if (sha) payload.sha = sha;
  if (branch) payload.branch = branch;

  const res = await githubFetch(
    token,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    }
  );
  if (!res.ok) {
    throw new GitHubApiError(await parseErrorMessage(res), res.status);
  }
  const data = (await res.json()) as { content?: { sha?: string } };
  return { sha: data.content?.sha || '' };
}

export async function getTopics(
  token: string,
  owner: string,
  repo: string
): Promise<string[]> {
  const res = await githubFetch(
    token,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/topics`
  );
  if (!res.ok) {
    throw new GitHubApiError(await parseErrorMessage(res), res.status);
  }
  const data = (await res.json()) as { names?: string[] };
  return Array.isArray(data.names) ? data.names : [];
}

export async function setTopics(
  token: string,
  owner: string,
  repo: string,
  topics: string[]
): Promise<string[]> {
  const unique = Array.from(
    new Set(
      topics
        .map((t) => t.toLowerCase().trim().replace(/[^a-z0-9-]/g, '-'))
        .filter(Boolean)
    )
  );
  const res = await githubFetch(
    token,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/topics`,
    {
      method: 'PUT',
      body: JSON.stringify({ names: unique }),
    }
  );
  if (!res.ok) {
    throw new GitHubApiError(await parseErrorMessage(res), res.status);
  }
  const data = (await res.json()) as { names?: string[] };
  return data.names || unique;
}

export async function createRepository(
  token: string,
  repoName: string,
  description: string
): Promise<{ owner: string; name: string; default_branch: string; html_url: string }> {
  const err = validateRepoName(repoName);
  if (err) throw new GitHubApiError(err, 400);

  const res = await githubFetch(token, '/user/repos', {
    method: 'POST',
    body: JSON.stringify({
      name: repoName.trim(),
      description: description.slice(0, 300),
      private: false,
      auto_init: false,
    }),
  });
  if (!res.ok) {
    throw new GitHubApiError(await parseErrorMessage(res), res.status);
  }
  const data = (await res.json()) as {
    owner: { login: string };
    name: string;
    default_branch: string;
    html_url: string;
  };
  return {
    owner: data.owner.login,
    name: data.name,
    default_branch: data.default_branch || 'main',
    html_url: data.html_url,
  };
}

export async function enableGitHubPages(
  token: string,
  owner: string,
  repo: string,
  branch = 'main'
): Promise<string> {
  const res = await githubFetch(
    token,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pages`,
    {
      method: 'POST',
      body: JSON.stringify({
        source: {
          branch,
          path: '/',
        },
      }),
    }
  );
  if (res.status === 409) {
    return computePagesUrl(owner, repo);
  }
  if (!res.ok) {
    throw new GitHubApiError(await parseErrorMessage(res), res.status);
  }
  const data = (await res.json()) as { html_url?: string };
  return data.html_url || computePagesUrl(owner, repo);
}

export async function getCustomDomain(
  token: string,
  owner: string,
  repo: string
): Promise<string | null> {
  try {
    const file = await getRepoFile(token, owner, repo, 'CNAME');
    const domain = file.content.trim().split(/\r?\n/)[0]?.trim();
    return domain || null;
  } catch (err) {
    if (err instanceof GitHubApiError && err.status === 404) {
      return null;
    }
    throw err;
  }
}

export async function setCustomDomain(
  token: string,
  owner: string,
  repo: string,
  rawDomain: string
): Promise<{ domain: string }> {
  const validationError = validateDomain(rawDomain);
  if (validationError) {
    throw new GitHubApiError(validationError, 400);
  }
  const domain = normalizeDomain(rawDomain);

  let existingSha: string | undefined;
  try {
    const existing = await getRepoFile(token, owner, repo, 'CNAME');
    existingSha = existing.sha;
  } catch (err) {
    if (!(err instanceof GitHubApiError && err.status === 404)) {
      throw err;
    }
  }

  await putRepoFile(
    token,
    owner,
    repo,
    'CNAME',
    `${domain}\n`,
    `Set custom domain to ${domain}`,
    existingSha
  );

  return { domain };
}

export async function pauseWebsite(
  token: string,
  owner: string,
  repo: string,
  reason?: string
): Promise<{ repoName: string; owner: string; status: 'paused' }> {
  const indexFile = await getRepoFile(token, owner, repo, 'index.html');

  // Preserve original site in backup.html
  let backupSha: string | undefined;
  try {
    const existingBackup = await getRepoFile(token, owner, repo, 'backup.html');
    backupSha = existingBackup.sha;
  } catch (err) {
    if (!(err instanceof GitHubApiError && err.status === 404)) {
      throw err;
    }
  }

  await putRepoFile(
    token,
    owner,
    repo,
    'backup.html',
    indexFile.content,
    'Backup live index.html before scheduled pause',
    backupSha
  );

  // Replace index.html with clean neutral maintenance page
  const maintenanceHtml = buildMaintenanceHtml(repo, reason);
  await putRepoFile(
    token,
    owner,
    repo,
    'index.html',
    maintenanceHtml,
    `Pause site for scheduled maintenance${reason ? ` (${reason.slice(0, 60)})` : ''}`,
    indexFile.sha
  );

  // Add `paused` topic while preserving existing topics
  const currentTopics = await getTopics(token, owner, repo);
  await setTopics(token, owner, repo, [...currentTopics, 'paused']);

  return { repoName: repo, owner, status: 'paused' };
}

export async function restoreWebsite(
  token: string,
  owner: string,
  repo: string
): Promise<{ repoName: string; owner: string; status: 'live'; html: string }> {
  const backupFile = await getRepoFile(token, owner, repo, 'backup.html');

  let indexSha: string | undefined;
  try {
    const currentIndex = await getRepoFile(token, owner, repo, 'index.html');
    indexSha = currentIndex.sha;
  } catch (err) {
    if (!(err instanceof GitHubApiError && err.status === 404)) {
      throw err;
    }
  }

  await putRepoFile(
    token,
    owner,
    repo,
    'index.html',
    backupFile.content,
    'Restore website from backup.html',
    indexSha
  );

  const currentTopics = await getTopics(token, owner, repo);
  const updatedTopics = currentTopics.filter((t) => t !== 'paused');
  await setTopics(token, owner, repo, updatedTopics);

  return { repoName: repo, owner, status: 'live', html: backupFile.content };
}

export async function getCommitHistory(
  token: string,
  owner: string,
  repo: string
): Promise<CommitEntry[]> {
  const res = await githubFetch(
    token,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?path=index.html&per_page=5`
  );
  if (!res.ok) {
    throw new GitHubApiError(await parseErrorMessage(res), res.status);
  }
  const raw = (await res.json()) as Array<{
    sha: string;
    html_url: string;
    commit: {
      message: string;
      author: { name: string; date: string };
    };
  }>;
  return raw.map((c) => ({
    sha: c.sha,
    shortSha: c.sha.slice(0, 7),
    message: c.commit.message.split('\n')[0] || 'Updated index.html',
    author: c.commit.author?.name || owner,
    date: c.commit.author?.date || '',
    html_url: c.html_url,
  }));
}

export async function rollbackWebsite(
  token: string,
  owner: string,
  repo: string,
  commitSha: string
): Promise<{ repoName: string; owner: string; restoredSha: string; html: string }> {
  const historical = await getRepoFile(token, owner, repo, 'index.html', commitSha);

  let currentSha: string | undefined;
  try {
    const current = await getRepoFile(token, owner, repo, 'index.html');
    currentSha = current.sha;
  } catch (err) {
    if (!(err instanceof GitHubApiError && err.status === 404)) {
      throw err;
    }
  }

  await putRepoFile(
    token,
    owner,
    repo,
    'index.html',
    historical.content,
    `Rollback index.html to commit ${commitSha.slice(0, 7)}`,
    currentSha
  );

  return {
    repoName: repo,
    owner,
    restoredSha: commitSha.slice(0, 7),
    html: historical.content,
  };
}

export async function deleteRepository(
  token: string,
  owner: string,
  repo: string
): Promise<{ repoName: string; owner: string; deleted: true }> {
  const res = await githubFetch(
    token,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
    { method: 'DELETE' }
  );
  if (!res.ok) {
    throw new GitHubApiError(await parseErrorMessage(res), res.status);
  }
  return { repoName: repo, owner, deleted: true };
}
