"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { summaryParts } from "@/lib/summary-format";
import { generateSummary, prepareSummary } from "@/lib/summary-client";
import type { ProjectPageData } from "@/types/project.types";

const ERROR_AUTO_HIDE_MS = 5000;

type Stage = "idle" | "preparing" | "generating";

export function SummaryPanel({ project }: { project: ProjectPageData }) {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (error === null) {
      return;
    }

    const timeout = setTimeout(() => {
      setError(null);
    }, ERROR_AUTO_HIDE_MS);

    return () => {
      clearTimeout(timeout);
    };
  }, [error]);

  async function handleRequest() {
    if (stage !== "idle") {
      return;
    }

    setStage("preparing");
    setError(null);

    const prepared = await prepareSummary(project.id);

    if (!prepared.ok) {
      setStage("idle");
      setError(prepared.message);
      return;
    }

    if (!prepared.changed) {
      router.refresh();
      setStage("idle");
      return;
    }

    setStage("generating");

    const generated = await generateSummary(project.id, prepared.context);

    if (!generated.ok) {
      setStage("idle");
      setError(generated.message);
      return;
    }

    router.refresh();
    setStage("idle");
  }

  function renderContent() {
    if (stage === "preparing") {
      return (
        <div className="rounded-md border border-[#ddd] bg-white p-5 text-[15px] leading-[1.8] text-[#444] sm:p-8">
          <p>Gathering context, please wait ...</p>
        </div>
      );
    }

    if (stage === "generating") {
      return (
        <div className="rounded-md border border-[#ddd] bg-white p-5 text-[15px] leading-[1.8] text-[#444] sm:p-8">
          <p>Generating your summary ;)</p>
        </div>
      );
    }

    if (project.latest_summary) {
      const summary = summaryParts(project.latest_summary.content);

      return (
        <div className="rounded-md border border-[#ddd] bg-white p-5 text-[15px] leading-[1.8] text-[#444] sm:p-8">
          {summary.paragraphs.map((paragraph) => (
            <p key={paragraph} className="mb-4 last:mb-0">
              {paragraph}
            </p>
          ))}
          {summary.nextSteps.length > 0 ? (
            <div className="mt-6 border-t border-[#eee] pt-6">
              <h3 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.5px] text-[#333]">
                Next Steps
              </h3>
              <ul className="list-none">
                {summary.nextSteps.map((step) => (
                  <li
                    key={step}
                    className="relative mb-2 pl-5 text-sm last:mb-0"
                  >
                    <span
                      className="absolute left-0 text-[#999]"
                      aria-hidden="true"
                    >
                      →
                    </span>
                    {step}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      );
    }

    return (
      <div className="border border-dashed border-[#ddd] bg-[#f9f9f9] px-8 py-8 text-center text-sm text-[#999]">
        No summary has been generated yet.
      </div>
    );
  }

  return (
    <section className="mb-[60px] last:mb-0">
      <div className="mb-6 flex items-center justify-between gap-4 border-b border-[#ddd] pb-3">
        <h2 className="text-sm font-semibold uppercase tracking-[1px] text-[#333]">
          Summary
        </h2>
        <div className="flex flex-col items-end gap-2">
          <button
            type="button"
            onClick={() => void handleRequest()}
            disabled={stage !== "idle"}
            className="border border-[#333] bg-white px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#333] transition-colors hover:bg-[#f9f9f9] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {stage === "idle" ? "Request summary" : "Requesting..."}
          </button>
          {error ? (
            <p role="alert" className="text-right text-xs text-red-700">
              {error}
            </p>
          ) : null}
        </div>
      </div>
      {renderContent()}
    </section>
  );
}
