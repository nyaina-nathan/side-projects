// lib/github.ts
import { App } from '@octokit/app';
import { RequestError } from '@octokit/request-error';
import { SignJWT, jwtVerify } from 'jose';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim().length === 0) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const GH_APP_ID = requireEnv('GH_APP_ID');
export const GH_PRIVATE_KEY = requireEnv('GH_PRIVATE_KEY');
export const GH_APP_SLUG = requireEnv('GH_APP_SLUG');

const STATE_SECRET = new TextEncoder().encode(requireEnv('STATE_SECRET'));

const githubApp = new App({
  appId: GH_APP_ID,
  privateKey: GH_PRIVATE_KEY,
});

export async function generateSignedState(payload: {
  userId: string;
}): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + 600;
  const token = await new SignJWT({
    user_id: payload.userId,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt(now)
    .setExpirationTime(expiresAt)
    .sign(STATE_SECRET);

  return token;
}

export function buildGithubInstallUrl(state: string): string {
  const baseUrl = process.env.APP_BASE_URL || 'http://localhost:3000';
  const url = new URL(
    `https://github.com/apps/${GH_APP_SLUG}/installations/new`
  );
  url.searchParams.append('state', state);
  url.searchParams.append('redirect_uri', `${baseUrl}/api/github/callback`);

  return url.toString();
}

export function buildGithubCallbackRedirectUrl(errorCode?: string): string {
  const baseUrl = process.env.APP_BASE_URL || 'http://localhost:3000';
  const url = new URL('/home', baseUrl);

  if (errorCode) {
    url.searchParams.append('github_error', errorCode);
  }

  return url.toString();
}

export function toCallbackErrorCode(error: unknown): string {
  if (error instanceof RequestError) {
    if (error.status === 401 || error.status === 403) {
      return 'github_unauthorized';
    }
    if (error.status && error.status >= 500) {
      return 'github_unavailable';
    }
  }

  if (error instanceof Error) {
    if (error.message.includes('Invalid or expired state token')) {
      return 'invalid_state';
    }
    if (error.message.includes('State token does not match')) {
      return 'user_mismatch';
    }
    if (error.message.includes('No GitHub installation')) {
      return 'missing_installation';
    }
  }

  return 'unknown';
}

export async function verifySignedState(
  token: string
): Promise<{ userId: string }> {
  try {
    const { payload } = await jwtVerify(token, STATE_SECRET);
    return {
      userId: payload.user_id as string,
    };
  } catch {
    throw new Error('Invalid or expired state token');
  }
}

export async function getGitHubAppInstallationOctokit(installationId: number) {
  try {
    const octokit = await githubApp.getInstallationOctokit(installationId);
    return octokit;
  } catch (error) {
    throw toGitHubError(error, 'Failed to authenticate with GitHub');
  }
}

function toGitHubError(error: unknown, fallbackMessage: string): Error {
  if (error instanceof RequestError) {
    return new Error(
      `${fallbackMessage} (status: ${error.status ?? 'unknown'})`
    );
  }
  if (error instanceof Error) {
    return new Error(`${fallbackMessage}: ${error.message}`);
  }
  return new Error(fallbackMessage);
}

export async function listInstallationRepos(
  installationId: number,
  maxPages = 10
) {
  const octokit = await getGitHubAppInstallationOctokit(installationId);
  const repositories = [];
  let page = 1;

  while (page <= maxPages) {
    const response = await octokit.request('GET /installation/repositories', {
      per_page: 100,
      page,
    });

    repositories.push(...response.data.repositories);
    if (response.data.repositories.length < 100) break;
    page += 1;
  }

  return repositories;
}

type FetchCommitsOptions = {
  since?: string;
  untilSha?: string;
  maxPages?: number;
};

export async function fetchCommitsSince(
  installationId: number,
  owner: string,
  repo: string,
  options: FetchCommitsOptions = {}
) {
  const { since, untilSha, maxPages = 10 } = options;
  const octokit = await getGitHubAppInstallationOctokit(installationId);

  const commits = [];
  let page = 1;
  let reachedUntilSha = false;

  while (page <= maxPages) {
    const response = await octokit.request(
      'GET /repos/{owner}/{repo}/commits',
      {
        owner,
        repo,
        since: since ? new Date(since).toISOString() : undefined,
        per_page: 100,
        page,
      }
    );

    for (const commit of response.data) {
      if (untilSha && commit.sha === untilSha) {
        reachedUntilSha = true;
        break;
      }

      commits.push({
        sha: commit.sha,
        message: commit.commit.message,
        author: {
          name: commit.commit.author?.name ?? '',
          email: commit.commit.author?.email ?? '',
          date: commit.commit.author?.date ?? '',
        },
        author_username: commit.author?.login ?? null,
        html_url: commit.html_url,
      });
    }

    if (reachedUntilSha || response.data.length < 100) break;
    page += 1;
  }

  return { commits, reachedUntilSha };
}

export async function fetchCommitDiff(
  installationId: number,
  owner: string,
  repo: string,
  sha: string
): Promise<string> {
  const octokit = await getGitHubAppInstallationOctokit(installationId);
  const response = await octokit.request(
    'GET /repos/{owner}/{repo}/commits/{sha}',
    {
      owner,
      repo,
      sha,
      headers: { accept: 'application/vnd.github.v3.diff' },
    }
  );

  return typeof response.data === 'string'
    ? response.data
    : String(response.data ?? '');
}

type FileContent = {
  content?: string;
  encoding?: string;
};

function decodeFileContent(data: unknown): string | null {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return null;
  }

  const { content, encoding } = data as FileContent;

  if (typeof content !== 'string' || encoding !== 'base64') {
    return null;
  }

  return Buffer.from(content, 'base64').toString('utf8');
}

export async function fetchRepoFile(
  installationId: number,
  owner: string,
  repo: string,
  path: string
): Promise<string | null> {
  const octokit = await getGitHubAppInstallationOctokit(installationId);

  try {
    const response = await octokit.request(
      'GET /repos/{owner}/{repo}/contents/{path}',
      { owner, repo, path }
    );

    return decodeFileContent(response.data);
  } catch (error) {
    if (error instanceof RequestError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export async function fetchReadme(
  installationId: number,
  owner: string,
  repo: string
): Promise<string | null> {
  const octokit = await getGitHubAppInstallationOctokit(installationId);

  try {
    const response = await octokit.request(
      'GET /repos/{owner}/{repo}/readme',
      { owner, repo }
    );

    return decodeFileContent(response.data);
  } catch (error) {
    if (error instanceof RequestError && error.status === 404) {
      return null;
    }
    throw error;
  }
}
