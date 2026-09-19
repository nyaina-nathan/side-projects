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
