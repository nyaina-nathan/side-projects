"use client";

import { useEffect, useRef, useState } from "react";
import type { Commit, CommitList } from "@/types/github.types";

const PER_PAGE = 10;

function commitsSignature(commits: Commit[]): string {
  const newest = commits[0];

  return `${commits.length}:${newest ? `${newest.id}:${newest.sha}` : "empty"}`;
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function shortHash(sha: string): string {
  return sha.slice(0, 7);
}

function readErrorMessage(response: Response): Promise<string> {
  return response
    .json()
    .then((data: { error?: { message?: string } }) =>
      data.error?.message ?? "Unable to load commit history.",
    )
    .catch(() => "Unable to load commit history.");
}

export function CommitHistory({
  projectId,
  initialCommits,
}: {
  projectId: string;
  initialCommits: Commit[];
}) {
  const initialTotalPage = Math.max(1, Math.ceil(initialCommits.length / PER_PAGE));
  const [commits, setCommits] = useState(initialCommits.slice(0, PER_PAGE));
  const [page, setPage] = useState(1);
  const [totalPage, setTotalPage] = useState(initialTotalPage);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signature = commitsSignature(initialCommits);
  const previousSignature = useRef(signature);

  useEffect(() => {
    if (previousSignature.current === signature) {
      return;
    }

    previousSignature.current = signature;
    setCommits(initialCommits.slice(0, PER_PAGE));
    setPage(1);
    setTotalPage(Math.max(1, Math.ceil(initialCommits.length / PER_PAGE)));
    setLoading(false);
    setError(null);
  }, [initialCommits, signature]);

  async function changePage(nextPage: number) {
    if (loading || nextPage < 1 || nextPage > totalPage || nextPage === page) {
      return;
    }

    if (nextPage === 1) {
      setPage(1);
      setCommits(initialCommits.slice(0, PER_PAGE));
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/projects/${projectId}/github-connection/commits?page=${nextPage}&perPage=${PER_PAGE}`,
        { credentials: "include" },
      );

      if (!response.ok) {
        throw new Error(await readErrorMessage(response));
      }

      const result = (await response.json()) as CommitList;
      setCommits(result.commits);
      setPage(result.meta.page);
      setTotalPage(Math.max(1, result.meta.totalPage));
    } catch (fetchError) {
      setError(
        fetchError instanceof Error
          ? fetchError.message
          : "Unable to load commit history.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (initialCommits.length === 0) {
    return <p className="text-sm text-[#999]">No commit history available.</p>;
  }

  return (
    <div>
      <div className={loading ? "opacity-60" : undefined} aria-busy={loading}>
        {commits.map((commit, index) => (
          <div
            key={commit.id}
            className={`flex flex-col items-start gap-2 py-3 text-[13px] sm:flex-row sm:items-center sm:gap-0 ${index < commits.length - 1 ? "border-b border-[#eee]" : ""}`}
          >
            <span className="shrink-0 font-semibold tracking-[0.5px] text-[#333]">
              {shortHash(commit.sha)}
            </span>
            <span className="flex-1 text-[#666] sm:mx-4">{commit.message}</span>
            <time className="shrink-0 text-xs text-[#999]" dateTime={commit.authored_at}>
              {formatDate(commit.authored_at)}
            </time>
            <a
              href={commit.url}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 rounded border border-[#ddd] bg-white px-3 py-1.5 text-xs transition-colors hover:bg-[#f9f9f9]"
            >
              See details
            </a>
          </div>
        ))}
      </div>

      {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}

      {totalPage > 1 ? (
        <nav
          aria-label="Commit history pagination"
          className="mt-5 flex items-center justify-between border-t border-[#eee] pt-4 text-xs text-[#666]"
        >
          <button
            type="button"
            onClick={() => void changePage(page - 1)}
            disabled={loading || page === 1}
            className="rounded border border-[#ddd] bg-white px-3 py-1.5 transition-colors hover:bg-[#f9f9f9] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Previous
          </button>
          <span>
            Page {page} of {totalPage}
          </span>
          <button
            type="button"
            onClick={() => void changePage(page + 1)}
            disabled={loading || page === totalPage}
            className="rounded border border-[#ddd] bg-white px-3 py-1.5 transition-colors hover:bg-[#f9f9f9] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
          </button>
        </nav>
      ) : null}
    </div>
  );
}
