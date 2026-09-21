export function summaryParts(content: string | null) {
  if (!content) {
    return { paragraphs: [], nextSteps: [] };
  }

  const lines = content.split("\n");
  const nextStepsIndex = lines.findIndex((line) =>
    /^\s*next steps:?\s*$/i.test(line),
  );

  const proseLines = nextStepsIndex === -1 ? lines : lines.slice(0, nextStepsIndex);
  const nextStepLines = nextStepsIndex === -1 ? [] : lines.slice(nextStepsIndex + 1);

  return {
    paragraphs: proseLines
      .join("\n")
      .split(/\n\s*\n/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean),
    nextSteps: nextStepLines
      .map((line) => line.replace(/^\s*(?:→|[-*])\s*/, "").trim())
      .filter(Boolean),
  };
}
