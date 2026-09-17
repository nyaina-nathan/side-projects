"use client";

import { useEffect } from "react";
import {
  clearPendingProjectId,
  getPendingProjectId,
} from "@/lib/pending-project";

export function ClearPendingProject({ projectId }: { projectId: string }) {
  useEffect(() => {
    if (getPendingProjectId() === projectId) {
      clearPendingProjectId();
    }
  }, [projectId]);

  return null;
}
