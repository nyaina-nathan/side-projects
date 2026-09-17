// lib/github.ts
import { App } from '@octokit/app';
import { SignJWT, jwtVerify } from 'jose';

export const GH_APP_ID = process.env.GH_APP_ID!;
export const GH_PRIVATE_KEY = process.env.GH_PRIVATE_KEY!;
export const GH_APP_SLUG = process.env.GH_APP_SLUG!;

const STATE_SECRET = new TextEncoder().encode(
  process.env.STATE_SECRET || 'state-signing-secret'
);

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

export function buildGithubCallbackRedirectUrl(): string {
  const baseUrl = process.env.APP_BASE_URL || 'http://localhost:3000';

  return new URL('/home', baseUrl).toString();
}

export async function verifySignedState(
  token: string
): Promise<{ userId: string }> {
  try {
    const { payload } = await jwtVerify(token, STATE_SECRET);
    return {
      userId: payload.user_id as string,
    };
  } catch (error) {
    console.error('State token verification failed:', error);
    throw new Error('Invalid or expired state token');
  }
}

export async function getGitHubAppInstallationOctokit(installationId: number) {
  try {
    const octokit = await githubApp.getInstallationOctokit(installationId);
    return octokit;
  } catch (error) {
    console.error('Failed to get GitHub installation octokit:', error);
    throw new Error('Failed to authenticate with GitHub');
  }
}

export async function listInstallationRepos(installationId: number) {
  const octokit = await getGitHubAppInstallationOctokit(installationId);
  const repositories = [];
  let page = 1;

  while (true) {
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

export async function fetchCommitsSince(
  installationId: number,
  owner: string,
  repo: string,
  since?: string
) {
  const octokit = await getGitHubAppInstallationOctokit(installationId);

  try {
    const commits = [];
    let page = 1;

    while (true) {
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

      commits.push(
        ...response.data.map((commit) => ({
          sha: commit.sha,
          message: commit.commit.message,
          author: {
            name: commit.commit.author?.name ?? '',
            email: commit.commit.author?.email ?? '',
            date: commit.commit.author?.date ?? '',
          },
          author_username: commit.author?.login ?? null,
          html_url: commit.html_url,
        }))
      );
      if (response.data.length < 100) break;
      page += 1;
    }

    return commits;
  } catch (error) {
    console.error('Failed to fetch commits:', error);
    throw error;
  }
}