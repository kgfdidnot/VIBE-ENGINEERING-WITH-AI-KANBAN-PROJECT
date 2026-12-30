export type AccentColor = "primary" | "secondary" | "tertiary";

export type ThemeMode = "day" | "night";

export type ThemePalette = "cobalt" | "emerald" | "violet";

export type BoardLayout = "horizontal" | "vertical";

export const TEAM_ROSTER: string[] = [];

export const THEME_PALETTES: {
  id: ThemePalette;
  label: string;
  swatch: string;
}[] = [
  { id: "cobalt", label: "Cobalt", swatch: "#4338ca" },
  { id: "emerald", label: "Emerald", swatch: "#059669" },
  { id: "violet", label: "Violet", swatch: "#7c3aed" },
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
}

export interface Column {
  id: string;
  title: string;
  accent: AccentColor;
  cards: Card[];
}

export interface BoardState {
  columns: Column[];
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
    }
  | { type: "DELETE_CARD"; columnId: string; cardId: string }
  | { type: "MOVE_CARD"; activeId: string; overId: string };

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
      };

      return {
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

      if (destinationId === action.columnId) {
        return {
          columns: state.columns.map((col) =>
            col.id === action.columnId
              ? {
                  ...col,
                  cards: col.cards.map((card) =>
                    card.id === action.cardId
                      ? {
                          ...card,
                          title,
                          details,
                          assignee,
                          ...(action.priority ? { priority: action.priority } : {}),
                          ...(action.dueDate !== undefined ? { dueDate: action.dueDate } : {}),
                          ...(action.labels ? { labels: action.labels } : {}),
                          ...(action.projectId !== undefined ? { projectId: action.projectId } : {}),
                        }
                      : card
                  ),
                }
              : col
          ),
        };
      }

      const sourceCol = state.columns.find((col) => col.id === action.columnId);
      const existing = sourceCol?.cards.find((c) => c.id === action.cardId);
      if (!existing) return state;

      const updatedCard: Card = {
        ...existing,
        title,
        details,
        assignee,
        ...(action.priority ? { priority: action.priority } : {}),
        ...(action.dueDate !== undefined ? { dueDate: action.dueDate } : {}),
        ...(action.labels ? { labels: action.labels } : {}),
        ...(action.projectId !== undefined ? { projectId: action.projectId } : {}),
      };
      return {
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

    case "DELETE_CARD": {
      return {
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

    case "MOVE_CARD": {
      const { activeId, overId } = action;
      if (activeId === overId) return state;

      const source = findCardLocation(state.columns, activeId);
      if (!source) return state;

      const overCard = findCardLocation(state.columns, overId);
      const overColIndex = state.columns.findIndex((col) => col.id === overId);

      if (!overCard && overColIndex === -1) return state;

      const targetColIndex = overCard ? overCard.columnIndex : overColIndex;
      if (!overCard && source.columnIndex === targetColIndex) return state;

      const nextColumns = state.columns.map((col) => ({
        ...col,
        cards: [...col.cards],
      }));

      const [movedCard] = nextColumns[source.columnIndex].cards.splice(
        source.cardIndex,
        1
      );

      if (overCard) {
        nextColumns[targetColIndex].cards.splice(overCard.cardIndex, 0, movedCard);
      } else {
        nextColumns[targetColIndex].cards.push(movedCard);
      }

      return { columns: nextColumns };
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
