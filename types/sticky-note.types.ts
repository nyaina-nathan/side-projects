export type StickyNote = {
  id: string;
  content: string;
  created_at: string;
  updated_at: string;
};

export type StickyNoteList = {
  sticky_notes: StickyNote[];
};

export type CreateStickyNoteInput = {
  content: string;
};

export type UpdateStickyNoteInput = {
  content: string;
};
