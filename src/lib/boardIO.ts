import {
  BOARD_SCHEMA_VERSION,
  migrateBoard,
  type BoardState,
  type Project,
} from "./kanban";

export interface ExportedWorkspacePayload {
  schemaVersion: number;
  exportedAt: string;
  board: BoardState;
  projects: Project[];
}

export function buildBoardExportJson(
  board: BoardState,
  projects: Project[]
): string {
  const payload: ExportedWorkspacePayload = {
    schemaVersion: BOARD_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    board: { ...board, schemaVersion: BOARD_SCHEMA_VERSION },
    projects,
  };
  return JSON.stringify(payload, null, 2);
}

export function triggerJsonDownload(filename: string, json: string): void {
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export type ParseImportResult =
  | { ok: true; board: BoardState; projects: Project[]; cardCount: number; columnCount: number }
  | { ok: false; error: string };

export function parseBoardImportJson(rawText: string): ParseImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: "Invalid JSON file. Please choose a valid ORISIS export." };
  }

  if (!parsed || typeof parsed !== "object") {
    return { ok: false, error: "The JSON file must contain an object." };
  }

  const record = parsed as Record<string, unknown>;
  const boardCandidate =
    record.board && typeof record.board === "object" ? record.board : record;

  if (
    !boardCandidate ||
    typeof boardCandidate !== "object" ||
    !Array.isArray((boardCandidate as { columns?: unknown }).columns) ||
    (boardCandidate as { columns: unknown[] }).columns.length === 0
  ) {
    return {
      ok: false,
      error: "This file does not contain any valid board columns.",
    };
  }

  const { board } = migrateBoard(boardCandidate);
  const cardCount = board.columns.reduce((sum, col) => sum + col.cards.length, 0);
  const projects: Project[] = Array.isArray(record.projects)
    ? (record.projects as unknown[]).filter(
        (p): p is Project =>
          Boolean(p) &&
          typeof p === "object" &&
          typeof (p as Project).id === "string" &&
          typeof (p as Project).name === "string"
      )
    : [];

  return {
    ok: true,
    board,
    projects,
    cardCount,
    columnCount: board.columns.length,
  };
}
