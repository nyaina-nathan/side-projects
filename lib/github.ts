// lib/github.ts
import { App } from '@octokit/app';
import { Octokit } from '@octokit/rest';
import { SignJWT, jwtVerify } from 'jose';

export const GITHUB_APP_ID = process.env.GITHUB_APP_ID!;
export const GITHUB_PRIVATE_KEY = process.env.GITHUB_PRIVATE_KEY!;
export const GITHUB_APP_SLUG = process.env.GITHUB_APP_SLUG!;

const STATE_SECRET = new TextEncoder().encode(
  process.env.STATE_SECRET || 'state-signing-secret'
);

const githubApp = new App({
  appId: GITHUB_APP_ID,
  privateKey: GITHUB_PRIVATE_KEY,
});

export async function generateSignedState(payload: {
  projectId: string;
  userId: string;
}): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + 600;
  const token = await new SignJWT({
    project_id: payload.projectId,
    user_id: payload.userId,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt(now)
    .setExpirationTime(expiresAt)
    .sign(STATE_SECRET);

  return token;
}

export function buildGithubInstallUrl(state: string): string {
  const url = new URL(
    `https://github.com/apps/${GITHUB_APP_SLUG}/installations/new`
  );
  url.searchParams.append('state', state);
  url.searchParams.append(
    'redirect_uri',
    `${process.env.APP_BASE_URL}/api/github/callback`
  );

  return url.toString();
}

export function buildGithubCallbackRedirectUrl(
  projectId: string | null,
  result: { github: 'connected' | 'error'; error?: string }
): string {
  const baseUrl = process.env.APP_BASE_URL || 'http://localhost:3000';
  const path = projectId ? `/projects/${projectId}` : '/projects';
  const url = new URL(`${baseUrl}${path}`);
  url.searchParams.append('github', result.github);

  if (result.error) {
    url.searchParams.append('error', result.error);
  }

  return url.toString();
}

export async function verifySignedState(
  token: string
): Promise<{ projectId: string; userId: string }> {
  try {
    const { payload } = await jwtVerify(token, STATE_SECRET);
    return {
      projectId: payload.project_id as string,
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
  const response = await octokit.request('GET /installation/repositories');

  return response.data.repositories;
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

export async function getCommitDiff(
  installationId: number,
  owner: string,
  repo: string,
  sha: string
) {
  const octokit = await getGitHubAppInstallationOctokit(installationId);

  try {
    const response = await octokit.request('GET /repos/{owner}/{repo}/commits/{ref}', {
      owner,
      repo,
      ref: sha,
    });

    return response.data;
  } catch (error) {
    console.error('Failed to fetch commit diff:', error);
    throw error;
  }
}

export async function getREADME(
  installationId: number,
  owner: string,
  repo: string
) {
  const octokit = await getGitHubAppInstallationOctokit(installationId);

  try {
    const response = await octokit.request('GET /repos/{owner}/{repo}/readme', {
      owner,
      repo,
    });

    // Decode base64 content
    const content = Buffer.from(response.data.content, 'base64').toString(
      'utf-8'
    );
    return content;
  } catch (error) {
    // README might not exist, which is fine
    console.debug('README not found:', error);
    return null;
  }
}

export async function getProjectManifest(
  installationId: number,
  owner: string,
  repo: string,
  filename: 'package.json' | 'pyproject.toml' = 'package.json'
) {
  const octokit = await getGitHubAppInstallationOctokit(installationId);

  try {
    const response = await octokit.request('GET /repos/{owner}/{repo}/contents/{path}', {
      owner,
      repo,
      path: filename,
    });

    if (Array.isArray(response.data) || response.data.type !== 'file') {
      return null;
    }

    const content = Buffer.from(response.data.content, 'base64').toString(
      'utf-8'
    );
    return content;
  } catch (error) {
    console.debug(`${filename} not found:`, error);
    return null;
  }
}