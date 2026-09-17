"use client";

import { useState } from "react";
import { RepoOption } from "@/components/projects/RepoOption";
import type { GithubRepo } from "@/types/github.types";

export function RepoList({
  repos,
  name = "repo",
  selected,
  onSelect,
}: {
  repos: GithubRepo[];
  name?: string;
  selected: string | null;
  onSelect: (fullName: string) => void;
}) {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = normalizedQuery
    ? repos.filter((repo) =>
        repo.full_name.toLowerCase().includes(normalizedQuery),
      )
    : repos;

  return (
    <div className="flex flex-col gap-3">
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
          }
        }}
        placeholder="Search repositories"
        aria-label="Search repositories"
        className="h-10 w-full border border-neutral-300 bg-white px-3 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10"
      />

      {filtered.length === 0 ? (
        <p className="py-6 text-center text-xs text-neutral-400">
          No repositories match your search.
        </p>
      ) : (
        <fieldset className="max-h-56 overflow-y-auto">
          <legend className="sr-only">Repositories</legend>
          <div className="flex flex-col gap-2">
            {filtered.map((repo) => (
              <RepoOption
                key={repo.id}
                repo={repo}
                name={name}
                selected={selected === repo.full_name}
                onSelect={onSelect}
              />
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}
