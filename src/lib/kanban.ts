export type AccentColor = "primary" | "secondary" | "tertiary";

export type ThemeMode = "day" | "night";

export type ThemePalette = "cobalt" | "emerald" | "violet";

export type BoardLayout = "horizontal" | "swimlanes" | "vertical";

export type LaneId = "marketing" | "design" | "development" | "general";

export type NoteColor = "yellow" | "white";

export const BOARD_SCHEMA_VERSION = 2;

export const BOARD_BACKUP_KEY = "orisis-board-backup-v1";

export const LANES: { id: LaneId; label: string; bgVar: string }[] = [
  { id: "marketing", label: "Marketing", bgVar: "var(--lane-marketing)" },
  { id: "design", label: "Design", bgVar: "var(--lane-design)" },
  { id: "development", label: "Development", bgVar: "var(--lane-dev)" },
  { id: "general", label: "General", bgVar: "var(--lane-general)" },
];

export const NOTE_COLORS: { id: NoteColor; label: string; bgVar: string }[] = [
  { id: "yellow", label: "Yellow", bgVar: "var(--note-yellow)" },
  { id: "white", label: "White", bgVar: "var(--note-white)" },
];

export const TEAM_ROSTER: string[] = [];

export const THEME_PALETTES: {
  id: ThemePalette;
  label: string;
  swatch: string;
}[] = [
  { id: "cobalt", label: "Cobalt", swatch: "#2F5BD7" },
  { id: "emerald", label: "Emerald", swatch: "#15803d" },
  { id: "violet", label: "Violet", swatch: "#5744d6" },
];

export interface Card {
  id: string;
  title: string;
  details: string;
  assignee: string;
  priority?: "Low" | "Medium" | "High";
  dueDate?: string;
  labels?: string[];
  projectId?: string;
  lane?: LaneId;
  noteColor?: NoteColor;
}

export interface Column {
  id: string;
  title: string;
  accent: AccentColor;
  cards: Card[];
}

export interface BoardState {
  columns: Column[];
  schemaVersion?: number;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  status: "Planning" | "Active" | "Completed";
  startDate: string;
  deadline: string;
}

export type BoardAction =
  | { type: "REPLACE_BOARD"; board: BoardState }
  | { type: "RENAME_COLUMN"; columnId: string; title: string }
  | {
      type: "ADD_CARD";
      columnId: string;
      title: string;
      details: string;
      assignee: string;
      priority?: Card["priority"];
      dueDate?: string;
      labels?: string[];
      projectId?: string;
      lane?: LaneId;
      noteColor?: NoteColor;
      id?: string;
    }
  | {
      type: "UPDATE_CARD";
      columnId: string;
      cardId: string;
      targetColumnId?: string;
      title: string;
      details: string;
      assignee: string;
      priority?: Card["priority"];
      dueDate?: string;
      labels?: string[];
      projectId?: string;
      lane?: LaneId;
      noteColor?: NoteColor;
    }
  | { type: "DUPLICATE_CARD"; columnId: string; cardId: string; newId?: string }
  | { type: "DELETE_CARD"; columnId: string; cardId: string }
  | { type: "RESTORE_CARD"; columnId: string; card: Card; index: number }
  | {
      type: "MOVE_CARD_TO";
      columnId: string;
      cardId: string;
      targetColumnId: string;
      targetLane?: LaneId;
    }
  | { type: "MOVE_CARD"; activeId: string; overId: string; targetLane?: LaneId };

export const INITIAL_BOARD: BoardState = {
  columns: [
    {
      id: "col-backlog",
      title: "Backlog",
      accent: "primary",
      cards: [
        {
          id: "card-1",
          title: "Define Q4 onboarding metrics",
          details: "Align activation milestones across product and analytics.",
          assignee: "Unassigned",
        },
        {
          id: "card-2",
          title: "Audit mobile breakpoint spacing",
          details: "Verify column scroll behavior on compact tablet viewports.",
          assignee: "Unassigned",
        },
      ],
    },
    {
      id: "col-todo",
      title: "To Do",
      accent: "secondary",
      cards: [
        {
          id: "card-3",
          title: "Draft API error copy guide",
          details: "Standardize actionable recovery messages for client forms.",
          assignee: "Unassigned",
        },
        {
          id: "card-4",
          title: "Configure CI bundle budget",
          details: "Track client route chunk sizes on pull requests.",
          assignee: "Unassigned",
        },
      ],
    },
    {
      id: "col-progress",
      title: "In Progress",
      accent: "tertiary",
      cards: [
        {
          id: "card-5",
          title: "Build Day and Night tokens",
          details: "Calibrate contrast ratios across primary, coral, and teal accents.",
          assignee: "Unassigned",
        },
        {
          id: "card-6",
          title: "Implement drag overlay physics",
          details: "Smooth card elevation and drop transitions across columns.",
          assignee: "Unassigned",
        },
      ],
    },
    {
      id: "col-review",
      title: "In Review",
      accent: "primary",
      cards: [
        {
          id: "card-7",
          title: "Review accessibility focus rings",
          details: "Ensure keyboard drag-and-drop and form controls meet WCAG AA.",
          assignee: "Unassigned",
        },
        {
          id: "card-8",
          title: "Validate keyboard navigation flow",
          details: "Confirm tab order across board controls and modal dialogs.",
          assignee: "Unassigned",
        },
      ],
    },
    {
      id: "col-done",
      title: "Done",
      accent: "tertiary",
      cards: [
        {
          id: "card-9",
          title: "Establish component tokens",
          details: "Document surface elevations, border radii, and type scale.",
          assignee: "Unassigned",
        },
        {
          id: "card-10",
          title: "Finalize sprint kickoff roster",
          details: "Confirm owners across design, frontend, and QA streams.",
          assignee: "Unassigned",
        },
      ],
    },
  ],
};

function findCardLocation(
  columns: Column[],
  cardId: string
): { columnIndex: number; cardIndex: number } | null {
  for (let columnIndex = 0; columnIndex < columns.length; columnIndex++) {
    const cardIndex = columns[columnIndex].cards.findIndex(
      (card) => card.id === cardId
    );
    if (cardIndex !== -1) {
      return { columnIndex, cardIndex };
    }
  }
  return null;
}

export function createCardId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `card-${crypto.randomUUID()}`;
  }
  return `card-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function getCardLane(card: Card): LaneId {
  if (
    card.lane === "marketing" ||
    card.lane === "design" ||
    card.lane === "development" ||
    card.lane === "general"
  ) {
    return card.lane;
  }
  return "general";
}

export function getLaneLabel(lane: LaneId): string {
  return LANES.find((item) => item.id === lane)?.label ?? "General";
}

export function getCardNoteColor(card: Card): NoteColor {
  if (card.noteColor === "yellow" || card.noteColor === "white") {
    return card.noteColor;
  }
  let hash = 0;
  for (let i = 0; i < card.id.length; i++) {
    hash = (hash * 31 + card.id.charCodeAt(i)) >>> 0;
  }
  return hash % 3 === 0 ? "white" : "yellow";
}

export function isCardOverdue(card: Card, todayIso?: string): boolean {
  if (!card.dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(card.dueDate)) return false;
  const today = todayIso ?? new Date().toISOString().slice(0, 10);
  return card.dueDate < today;
}

export function migrateBoard(
  raw: unknown,
  legacyAssignees: Set<string> = new Set()
): { board: BoardState; migrated: boolean; backup?: string } {
  if (!raw || typeof raw !== "object") {
    return { board: INITIAL_BOARD, migrated: false };
  }
  const candidate = raw as { columns?: unknown; schemaVersion?: unknown };
  if (!Array.isArray(candidate.columns) || candidate.columns.length === 0) {
    return { board: INITIAL_BOARD, migrated: false };
  }

  const alreadyCurrent = candidate.schemaVersion === BOARD_SCHEMA_VERSION;
  const backup = alreadyCurrent ? undefined : JSON.stringify(raw);

  const columns: Column[] = [];
  for (const colRaw of candidate.columns) {
    if (!colRaw || typeof colRaw !== "object") continue;
    const col = colRaw as Record<string, unknown>;
    if (typeof col.id !== "string" || typeof col.title !== "string") continue;
    const accent: AccentColor =
      col.accent === "secondary" || col.accent === "tertiary" ? col.accent : "primary";
    const cardsRaw = Array.isArray(col.cards) ? col.cards : [];
    const cards: Card[] = [];
    for (const cardRaw of cardsRaw) {
      if (!cardRaw || typeof cardRaw !== "object") continue;
      const c = cardRaw as Record<string, unknown>;
      if (typeof c.id !== "string" || typeof c.title !== "string") continue;
      const rawAssignee = typeof c.assignee === "string" ? c.assignee.trim() : "";
      const assignee =
        !rawAssignee || legacyAssignees.has(rawAssignee) ? "Unassigned" : rawAssignee;
      const priority =
        c.priority === "Low" || c.priority === "Medium" || c.priority === "High"
          ? c.priority
          : undefined;
      const lane =
        c.lane === "marketing" ||
        c.lane === "design" ||
        c.lane === "development" ||
        c.lane === "general"
          ? c.lane
          : undefined;
      const noteColor =
        c.noteColor === "yellow" || c.noteColor === "white" ? c.noteColor : undefined;
      cards.push({
        id: c.id,
        title: c.title,
        details: typeof c.details === "string" ? c.details : "",
        assignee,
        ...(priority ? { priority } : {}),
        ...(typeof c.dueDate === "string" && c.dueDate ? { dueDate: c.dueDate } : {}),
        ...(Array.isArray(c.labels)
          ? { labels: c.labels.filter((l): l is string => typeof l === "string" && l.trim().length > 0) }
          : {}),
        ...(typeof c.projectId === "string" && c.projectId ? { projectId: c.projectId } : {}),
        ...(lane ? { lane } : {}),
        ...(noteColor ? { noteColor } : {}),
      });
    }
    columns.push({ id: col.id, title: col.title, accent, cards });
  }

  if (columns.length === 0) {
    return { board: INITIAL_BOARD, migrated: false };
  }

  return {
    board: { columns, schemaVersion: BOARD_SCHEMA_VERSION },
    migrated: !alreadyCurrent,
    backup,
  };
}

export function safeReadStorage(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeWriteStorage(key: string, value: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function boardReducer(
  state: BoardState,
  action: BoardAction
): BoardState {
  switch (action.type) {
    case "REPLACE_BOARD":
      return action.board;
    case "RENAME_COLUMN": {
      const nextTitle = action.title.trim();
      if (!nextTitle) return state;

      return {
        ...state,
        columns: state.columns.map((col) =>
          col.id === action.columnId ? { ...col, title: nextTitle } : col
        ),
      };
    }

    case "ADD_CARD": {
      const title = action.title.trim();
      if (!title) return state;

      const details = action.details.trim();
      const assignee = action.assignee.trim() || "Unassigned";
      const newCard: Card = {
        id: action.id ?? createCardId(),
        title,
        details,
        assignee,
        ...(action.priority ? { priority: action.priority } : {}),
        ...(action.dueDate ? { dueDate: action.dueDate } : {}),
        ...(action.labels?.length ? { labels: action.labels } : {}),
        ...(action.projectId ? { projectId: action.projectId } : {}),
        ...(action.lane ? { lane: action.lane } : {}),
        ...(action.noteColor ? { noteColor: action.noteColor } : {}),
      };

      return {
        ...state,
        columns: state.columns.map((col) =>
          col.id === action.columnId
            ? { ...col, cards: [...col.cards, newCard] }
            : col
        ),
      };
    }

    case "UPDATE_CARD": {
      const title = action.title.trim();
      if (!title) return state;

      const details = action.details.trim();
      const assignee = action.assignee.trim() || "Unassigned";
      const destinationId = action.targetColumnId ?? action.columnId;

      const mergeFields = (card: Card): Card => ({
        ...card,
        title,
        details,
        assignee,
        ...(action.priority ? { priority: action.priority } : {}),
        ...(action.dueDate !== undefined ? { dueDate: action.dueDate } : {}),
        ...(action.labels ? { labels: action.labels } : {}),
        ...(action.projectId !== undefined ? { projectId: action.projectId } : {}),
        ...(action.lane !== undefined ? { lane: action.lane } : {}),
        ...(action.noteColor !== undefined ? { noteColor: action.noteColor } : {}),
      });

      if (destinationId === action.columnId) {
        return {
          ...state,
          columns: state.columns.map((col) =>
            col.id === action.columnId
              ? {
                  ...col,
                  cards: col.cards.map((card) =>
                    card.id === action.cardId ? mergeFields(card) : card
                  ),
                }
              : col
          ),
        };
      }

      const sourceCol = state.columns.find((col) => col.id === action.columnId);
      const existing = sourceCol?.cards.find((c) => c.id === action.cardId);
      if (!existing) return state;

      const updatedCard = mergeFields(existing);
      return {
        ...state,
        columns: state.columns.map((col) => {
          if (col.id === action.columnId) {
            return {
              ...col,
              cards: col.cards.filter((c) => c.id !== action.cardId),
            };
          }
          if (col.id === destinationId) {
            return { ...col, cards: [...col.cards, updatedCard] };
          }
          return col;
        }),
      };
    }

    case "DUPLICATE_CARD": {
      const sourceCol = state.columns.find((col) => col.id === action.columnId);
      if (!sourceCol) return state;
      const index = sourceCol.cards.findIndex((c) => c.id === action.cardId);
      if (index === -1) return state;
      const orig = sourceCol.cards[index];
      const copy: Card = {
        ...orig,
        id: action.newId ?? createCardId(),
        title: `${orig.title} (copy)`,
        ...(orig.labels ? { labels: [...orig.labels] } : {}),
      };
      return {
        ...state,
        columns: state.columns.map((col) => {
          if (col.id !== action.columnId) return col;
          const next = [...col.cards];
          next.splice(index + 1, 0, copy);
          return { ...col, cards: next };
        }),
      };
    }

    case "DELETE_CARD": {
      return {
        ...state,
        columns: state.columns.map((col) =>
          col.id === action.columnId
            ? {
                ...col,
                cards: col.cards.filter((card) => card.id !== action.cardId),
              }
            : col
        ),
      };
    }

    case "RESTORE_CARD": {
      const exists = state.columns.some((col) =>
        col.cards.some((c) => c.id === action.card.id)
      );
      if (exists) return state;
      return {
        ...state,
        columns: state.columns.map((col) => {
          if (col.id !== action.columnId) return col;
          const next = [...col.cards];
          const clamped = Math.max(0, Math.min(action.index, next.length));
          next.splice(clamped, 0, action.card);
          return { ...col, cards: next };
        }),
      };
    }

    case "MOVE_CARD_TO": {
      const sourceCol = state.columns.find((col) => col.id === action.columnId);
      const existing = sourceCol?.cards.find((c) => c.id === action.cardId);
      if (!existing) return state;
      const targetExists = state.columns.some((col) => col.id === action.targetColumnId);
      if (!targetExists) return state;
      const nextLane = action.targetLane ?? existing.lane;
      const movedCard: Card = nextLane ? { ...existing, lane: nextLane } : existing;

      if (action.columnId === action.targetColumnId) {
        return {
          ...state,
          columns: state.columns.map((col) =>
            col.id === action.columnId
              ? {
                  ...col,
                  cards: col.cards.map((c) => (c.id === action.cardId ? movedCard : c)),
                }
              : col
          ),
        };
      }

      return {
        ...state,
        columns: state.columns.map((col) => {
          if (col.id === action.columnId) {
            return { ...col, cards: col.cards.filter((c) => c.id !== action.cardId) };
          }
          if (col.id === action.targetColumnId) {
            return { ...col, cards: [...col.cards, movedCard] };
          }
          return col;
        }),
      };
    }

    case "MOVE_CARD": {
      const { activeId, overId, targetLane } = action;
      const source = findCardLocation(state.columns, activeId);
      if (!source) return state;

      if (activeId === overId && !targetLane) return state;

      const overCard = findCardLocation(state.columns, overId);
      const overColIndex = state.columns.findIndex((col) => col.id === overId);

      if (!overCard && overColIndex === -1) {
        if (!targetLane) return state;
        return {
          ...state,
          columns: state.columns.map((col, idx) =>
            idx === source.columnIndex
              ? {
                  ...col,
                  cards: col.cards.map((c, ci) =>
                    ci === source.cardIndex ? { ...c, lane: targetLane } : c
                  ),
                }
              : col
          ),
        };
      }

      const targetColIndex = overCard ? overCard.columnIndex : overColIndex;
      if (!overCard && source.columnIndex === targetColIndex && !targetLane) return state;

      const nextColumns = state.columns.map((col) => ({
        ...col,
        cards: [...col.cards],
      }));

      const [rawMovedCard] = nextColumns[source.columnIndex].cards.splice(
        source.cardIndex,
        1
      );
      const movedCard = targetLane ? { ...rawMovedCard, lane: targetLane } : rawMovedCard;

      if (overCard && activeId !== overId) {
        nextColumns[targetColIndex].cards.splice(overCard.cardIndex, 0, movedCard);
      } else {
        nextColumns[targetColIndex].cards.push(movedCard);
      }

      return { ...state, columns: nextColumns };
    }
  }
}

export function boardPayloadKey(
  board: BoardState,
  projects: unknown,
  activities: unknown
): string {
  return JSON.stringify({ columns: board.columns, projects, activities });
}

export function resolveSaveResult(
  requestGeneration: number,
  latestGeneration: number,
  ok: boolean
): "ignore" | "commit" | "rollback" {
  if (requestGeneration !== latestGeneration) return "ignore";
  return ok ? "commit" : "rollback";
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function getAssigneeAccent(name: string): AccentColor {
  const accents: AccentColor[] = ["primary", "secondary", "tertiary"];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return accents[hash % accents.length];
}

export function getTeamMembers(
  columns: Column[]
): { name: string; count: number; accent: AccentColor }[] {
  const counts = new Map<string, number>();
  for (const col of columns) {
    for (const card of col.cards) {
      counts.set(card.assignee, (counts.get(card.assignee) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries()).map(([name, count]) => ({
    name,
    count,
    accent: getAssigneeAccent(name),
  }));
}
