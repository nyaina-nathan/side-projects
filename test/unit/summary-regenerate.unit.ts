import { beforeEach, describe, expect, it, vi } from "vitest";

const prismaMock = vi.hoisted(() => ({
  projects: {
    findUnique: vi.fn(),
  },
  github_connections: {
    findUnique: vi.fn(),
  },
  users: {
    findUnique: vi.fn(),
  },
  summary: {
    findFirst: vi.fn(),
    create: vi.fn(),
  },
  commits: {
    findMany: vi.fn(),
  },
  sticky_notes: {
    findFirst: vi.fn(),
  },
}));

const githubMock = vi.hoisted(() => ({
  fetchCommitDiff: vi.fn(),
  fetchReadme: vi.fn(),
  fetchRepoFile: vi.fn(),
}));

const openrouterMock = vi.hoisted(() => ({
  generateSummary: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));
vi.mock("@/lib/github", () => githubMock);
vi.mock("@/lib/openrouter", () => openrouterMock);

import {
  buildSummaryPrompt,
  fetchAndGateDiffs,
  fetchManifest,
  groupIntoStreaks,
  regenerateSummary,
} from "@/services/summary.services";

const USER_ID = "user-1";
const PROJECT_ID = "project-1";
const INSTALLATION_ID = "123456";

const projectRow = {
  id: PROJECT_ID,
  user_id: USER_ID,
  title: "My project",
  description: "a side project",
  created_at: new Date("2026-01-01T00:00:00.000Z"),
  updated_at: new Date("2026-01-01T00:00:00.000Z"),
};

const connectionRow = {
  id: "conn-1",
  project_id: PROJECT_ID,
  id_user: USER_ID,
  repo_owner: "adadev",
  repo_name: "myproject",
  default_branch: "main",
  status: "active",
  last_synced_sha: null,
  last_synced_at: null,
  connected_at: new Date("2026-01-01T00:00:00.000Z"),
};

function makeCommit(
  sha: string,
  authoredAt: string,
  createdAt: string,
  message = `commit ${sha}`,
) {
  return {
    id: `commit-${sha}`,
    project_id: PROJECT_ID,
    sha,
    message,
    author_name: "Ada Dev",
    author_username: "adadev",
    authored_at: new Date(authoredAt),
    url: `https://github.com/adadev/myproject/commit/${sha}`,
    created_at: new Date(createdAt),
  };
}

function mockHappyPath(
  overrides: {
    latestSummary?: unknown;
    commits?: unknown[];
    note?: unknown;
    connection?: unknown;
    installationId?: string | null;
  } = {},
) {
  prismaMock.projects.findUnique.mockResolvedValue(projectRow);
  prismaMock.github_connections.findUnique.mockResolvedValue(
    overrides.connection === undefined ? connectionRow : overrides.connection,
  );
  prismaMock.users.findUnique.mockResolvedValue({
    github_installation_id:
      overrides.installationId === undefined
        ? INSTALLATION_ID
        : overrides.installationId,
  });
  prismaMock.summary.findFirst.mockResolvedValue(overrides.latestSummary ?? null);
  prismaMock.commits.findMany.mockResolvedValue(overrides.commits ?? []);
  prismaMock.sticky_notes.findFirst.mockResolvedValue(overrides.note ?? null);
  prismaMock.summary.create.mockResolvedValue({
    id: "summary-new",
    content: "Fresh summary.\n\nNext Steps\n- keep going",
    created_at: new Date("2026-03-01T00:00:00.000Z"),
  });
  githubMock.fetchCommitDiff.mockResolvedValue("diff --git a/x b/x");
  githubMock.fetchReadme.mockResolvedValue("# Readme");
  githubMock.fetchRepoFile.mockResolvedValue('{"name":"myproject"}');
  openrouterMock.generateSummary.mockResolvedValue(
    "Fresh summary.\n\nNext Steps\n- keep going",
  );
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("groupIntoStreaks", () => {
  it("returns an empty array for no commits", () => {
    expect(groupIntoStreaks([])).toEqual([]);
  });

  it("puts a single commit in one streak", () => {
    const commits = [makeCommit("a", "2026-01-03T00:00:00Z", "2026-01-03T00:00:00Z")];

    expect(groupIntoStreaks(commits)).toEqual([commits]);
  });

  it("keeps commits within 24h in one streak", () => {
    const commits = [
      makeCommit("a", "2026-01-03T00:00:00Z", "2026-01-03T00:00:00Z"),
      makeCommit("b", "2026-01-02T12:00:00Z", "2026-01-02T12:00:00Z"),
    ];

    expect(groupIntoStreaks(commits)).toHaveLength(1);
  });

  it("treats an exactly 24h gap as the same streak", () => {
    const commits = [
      makeCommit("a", "2026-01-03T00:00:00Z", "2026-01-03T00:00:00Z"),
      makeCommit("b", "2026-01-02T00:00:00Z", "2026-01-02T00:00:00Z"),
    ];

    expect(groupIntoStreaks(commits)).toHaveLength(1);
  });

  it("splits streaks when the gap exceeds 24h, newest first", () => {
    const recent = [
      makeCommit("a", "2026-01-10T00:00:00Z", "2026-01-10T00:00:00Z"),
      makeCommit("b", "2026-01-09T00:00:00Z", "2026-01-09T00:00:00Z"),
    ];
    const older = [makeCommit("c", "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z")];

    const streaks = groupIntoStreaks([...recent, ...older]);

    expect(streaks).toEqual([recent, older]);
  });
});

describe("fetchAndGateDiffs", () => {
  const commits = [
    { sha: "a".repeat(40), message: "newer" },
    { sha: "b".repeat(40), message: "older" },
  ];

  it("fetches diffs in order and joins them", async () => {
    githubMock.fetchCommitDiff.mockResolvedValueOnce("diff-a");
    githubMock.fetchCommitDiff.mockResolvedValueOnce("diff-b");

    const result = await fetchAndGateDiffs(
      Number(INSTALLATION_ID),
      "adadev",
      "myproject",
      commits,
    );

    expect(githubMock.fetchCommitDiff).toHaveBeenCalledWith(
      123456,
      "adadev",
      "myproject",
      commits[0].sha,
    );
    expect(result).toContain("diff-a");
    expect(result).toContain("diff-b");
  });

  it("skips commits whose diff fetch fails", async () => {
    githubMock.fetchCommitDiff.mockRejectedValueOnce(new Error("boom"));
    githubMock.fetchCommitDiff.mockResolvedValueOnce("diff-b");

    const result = await fetchAndGateDiffs(
      123456,
      "adadev",
      "myproject",
      commits,
    );

    expect(result).toContain("diff-b");
    expect(result).not.toContain("boom");
  });

  it("stops once the size cap would be exceeded", async () => {
    githubMock.fetchCommitDiff.mockResolvedValueOnce("x".repeat(20));
    githubMock.fetchCommitDiff.mockResolvedValueOnce("y".repeat(20));

    const result = await fetchAndGateDiffs(
      123456,
      "adadev",
      "myproject",
      commits,
      50,
    );

    expect(result).toContain("x".repeat(20));
    expect(result).not.toContain("y".repeat(20));
    expect(githubMock.fetchCommitDiff).toHaveBeenCalledTimes(2);
  });

  it("returns an empty string when there are no commits", async () => {
    await expect(
      fetchAndGateDiffs(123456, "adadev", "myproject", []),
    ).resolves.toBe("");
  });
});

describe("fetchManifest", () => {
  it("returns the first manifest that exists", async () => {
    githubMock.fetchRepoFile
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce("name = 'myproject'");

    await expect(
      fetchManifest(123456, "adadev", "myproject"),
    ).resolves.toBe("name = 'myproject'");
    expect(githubMock.fetchRepoFile).toHaveBeenNthCalledWith(
      1,
      123456,
      "adadev",
      "myproject",
      "package.json",
    );
    expect(githubMock.fetchRepoFile).toHaveBeenNthCalledWith(
      2,
      123456,
      "adadev",
      "myproject",
      "pyproject.toml",
    );
  });

  it("returns null when no manifest is found", async () => {
    githubMock.fetchRepoFile.mockResolvedValue(null);

    await expect(
      fetchManifest(123456, "adadev", "myproject"),
    ).resolves.toBeNull();
  });
});

describe("buildSummaryPrompt", () => {
  const context = {
    project: { title: "My project", description: "a side project" },
    repo: { owner: "adadev", name: "myproject", branch: "main" },
    commits: [
      {
        sha: "a".repeat(40),
        message: "Fix retry",
        author_name: "Ada Dev",
        author_username: "adadev",
        authored_at: "2026-01-03T00:00:00Z",
      },
    ],
    diffs: "diff --git a/x b/x",
    readme: "# Readme",
    manifest: '{"name":"myproject"}',
    note: "remember the webhook",
  };

  it("includes every piece of context", () => {
    const [system, user] = buildSummaryPrompt(context);

    expect(system.role).toBe("system");
    expect(user.content).toContain("My project");
    expect(user.content).toContain("adadev/myproject");
    expect(user.content).toContain("Fix retry");
    expect(user.content).toContain("diff --git a/x b/x");
    expect(user.content).toContain("# Readme");
    expect(user.content).toContain('{"name":"myproject"}');
    expect(user.content).toContain("remember the webhook");
    expect(user.content).toContain("Next Steps");
  });

  it("handles missing optional context", () => {
    const [, user] = buildSummaryPrompt({
      ...context,
      commits: [],
      diffs: "",
      readme: null,
      manifest: null,
      note: null,
    });

    expect(user.content).toContain("No commits have been synced");
    expect(user.content).toContain("No diff data available.");
    expect(user.content).toContain("Not available.");
    expect(user.content).toContain("No note was left.");
  });
});

describe("regenerateSummary", () => {
  it("throws 404 when the project does not exist", async () => {
    prismaMock.projects.findUnique.mockResolvedValue(null);

    await expect(regenerateSummary(USER_ID, PROJECT_ID)).rejects.toMatchObject({
      status: 404,
    });
  });

  it("throws 403 when the project belongs to another user", async () => {
    prismaMock.projects.findUnique.mockResolvedValue({
      ...projectRow,
      user_id: "someone-else",
    });

    await expect(regenerateSummary(USER_ID, PROJECT_ID)).rejects.toMatchObject({
      status: 403,
    });
  });

  it("throws 409 when there is no connection", async () => {
    mockHappyPath({ connection: null });

    await expect(regenerateSummary(USER_ID, PROJECT_ID)).rejects.toMatchObject({
      status: 409,
    });
  });

  it("throws 409 when the connection is not active", async () => {
    mockHappyPath({ connection: { ...connectionRow, status: "error" } });

    await expect(regenerateSummary(USER_ID, PROJECT_ID)).rejects.toMatchObject({
      status: 409,
    });
  });

  it("throws 409 when the user has no installation", async () => {
    mockHappyPath({ installationId: null });

    await expect(regenerateSummary(USER_ID, PROJECT_ID)).rejects.toMatchObject({
      status: 409,
    });
  });

  it("returns the cached summary when nothing changed", async () => {
    const latest = {
      id: "summary-old",
      content: "old",
      created_at: new Date("2026-02-01T00:00:00.000Z"),
    };
    mockHappyPath({
      latestSummary: latest,
      commits: [
        makeCommit("a", "2026-01-01T00:00:00Z", "2026-01-15T00:00:00Z"),
      ],
      note: {
        id: "note-1",
        content: "n",
        created_at: new Date("2026-01-01T00:00:00.000Z"),
        updated_at: new Date("2026-01-15T00:00:00.000Z"),
      },
    });

    await expect(
      regenerateSummary(USER_ID, PROJECT_ID),
    ).resolves.toEqual({
      regenerated: false,
      summary: {
        id: "summary-old",
        content: "old",
        created_at: "2026-02-01T00:00:00.000Z",
      },
    });

    expect(openrouterMock.generateSummary).not.toHaveBeenCalled();
    expect(prismaMock.summary.create).not.toHaveBeenCalled();
  });

  it("regenerates when a commit was persisted after the last summary", async () => {
    mockHappyPath({
      latestSummary: {
        id: "summary-old",
        content: "old",
        created_at: new Date("2026-02-01T00:00:00.000Z"),
      },
      commits: [
        makeCommit("a", "2026-01-01T00:00:00Z", "2026-02-02T00:00:00Z"),
      ],
    });

    const result = await regenerateSummary(USER_ID, PROJECT_ID);

    expect(result.regenerated).toBe(true);
    expect(result.summary.id).toBe("summary-new");
    expect(openrouterMock.generateSummary).toHaveBeenCalledTimes(1);
    expect(prismaMock.summary.create).toHaveBeenCalledWith({
      data: {
        project_id: PROJECT_ID,
        content: "Fresh summary.\n\nNext Steps\n- keep going",
      },
    });
  });

  it("regenerates when the sticky note changed after the last summary", async () => {
    mockHappyPath({
      latestSummary: {
        id: "summary-old",
        content: "old",
        created_at: new Date("2026-02-01T00:00:00.000Z"),
      },
      note: {
        id: "note-1",
        content: "n",
        created_at: new Date("2026-01-01T00:00:00.000Z"),
        updated_at: new Date("2026-02-05T00:00:00.000Z"),
      },
    });

    const result = await regenerateSummary(USER_ID, PROJECT_ID);

    expect(result.regenerated).toBe(true);
  });

  it("generates for the first time even with no commits", async () => {
    mockHappyPath();

    const result = await regenerateSummary(USER_ID, PROJECT_ID);

    expect(result.regenerated).toBe(true);
    expect(openrouterMock.generateSummary).toHaveBeenCalledTimes(1);
  });

  it("still generates when individual diff fetches fail", async () => {
    mockHappyPath({
      commits: [
        makeCommit("a", "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z"),
      ],
    });
    githubMock.fetchCommitDiff.mockRejectedValue(new Error("diff failed"));

    const result = await regenerateSummary(USER_ID, PROJECT_ID);

    expect(result.regenerated).toBe(true);
  });

  it("propagates a summary generation failure without writing", async () => {
    mockHappyPath();
    openrouterMock.generateSummary.mockRejectedValue(new Error("openrouter down"));

    await expect(regenerateSummary(USER_ID, PROJECT_ID)).rejects.toThrow(
      "openrouter down",
    );
    expect(prismaMock.summary.create).not.toHaveBeenCalled();
  });
});
