export type Summary = {
  id: string;
  content: string;
  created_at: string;
};

export type SummaryList = {
  summaries: Summary[];
  total: number;
};

export type ListSummariesInput = {
  limit: number;
  offset: number;
};

export type SummaryMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type RegenerateResult = {
  regenerated: boolean;
  summary: Summary;
};

export type SummaryPromptContext = {
  project: { title: string; description: string | null };
  repo: { owner: string; name: string; branch: string };
  commits: {
    sha: string;
    message: string;
    author_name: string | null;
    author_username: string | null;
    authored_at: string;
  }[];
  diffs: string;
  readme: string | null;
  manifest: string | null;
  note: string | null;
};

export type PrepareSummaryResult =
  | { changed: true; context: SummaryPromptContext }
  | { changed: false; summary: Summary };
