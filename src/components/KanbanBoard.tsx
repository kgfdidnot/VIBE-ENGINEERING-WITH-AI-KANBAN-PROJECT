"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useId, useMemo, useReducer, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCorners,
  defaultDropAnimationSideEffects,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type DropAnimation,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  Activity,
  AlertTriangle,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  FolderKanban,
  ListTodo,
  Mail,
  Plus,
  Upload,
  X,
} from "lucide-react";
import {
  BOARD_BACKUP_KEY,
  BOARD_SCHEMA_VERSION,
  INITIAL_BOARD,
  LANES,
  boardReducer,
  createCardId,
  getCardLane,
  getLaneLabel,
  getTeamMembers,
  isCardOverdue,
  migrateBoard,
  safeWriteStorage,
  type AccentColor,
  type BoardLayout,
  type BoardState,
  type Card,
  type Column,
  type LaneId,
  type Project,
} from "@/lib/kanban";
import { getAuthRedirectUrl, supabase } from "@/lib/supabase";
import { KanbanCard } from "./KanbanCard";
import { KanbanColumn } from "./KanbanColumn";
import {
  WorkspaceChrome,
  type WorkspaceOption,
  type WorkspacePage,
} from "./WorkspaceChrome";
import { PortraitAvatar } from "./PortraitAvatar";
import { useTheme } from "./ThemeProvider";
import { useToast } from "./ToastProvider";
import type { ThemePreference } from "@/lib/theme";
import { useModalBehavior } from "@/lib/useModalBehavior";

const CardModal = dynamic(
  () => import("./CardModal").then((mod) => mod.CardModal),
  { ssr: false }
);

interface KanbanBoardProps {
  userId?: string;
  boardOwnerId?: string;
  workspaceId?: string;
  workspaces?: WorkspaceOption[];
  onWorkspaceChange?: (workspaceId: string) => void;
  userEmail?: string;
  userName?: string;
  onSignOut?: () => void;
}
type ModalState =
  | { mode: "create"; columnId: string; lane?: LaneId }
  | { mode: "edit"; columnId: string; card: Card }
  | null;
type ProjectForm = {
  id?: string;
  name: string;
  description: string;
  status: Project["status"];
  startDate: string;
  deadline: string;
};
type ActivityEvent = { id: string; summary: string; at: string };
interface WorkspaceMember {
  user_id: string;
  role: string;
  joined_at: string;
  profiles: { email: string; full_name: string };
}
interface WorkspaceInvite {
  id: string;
  invited_email: string;
  role: string;
  created_at: string;
}
interface PendingImport {
  board: BoardState;
  projects: Project[];
  cardCount: number;
  columnCount: number;
  fileName: string;
}

const OLD_SAMPLE_ASSIGNEES = new Set([
  "Maya Lin",
  "Devon Brooks",
  "Priya Nair",
  "Lucas Meyer",
  "Elena Vance",
  "Samir Patel",
  "Nadia Cho",
  "Marcus Cole",
]);

const dropAnimation: DropAnimation = {
  duration: 180,
  easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  sideEffects: defaultDropAnimationSideEffects({
    styles: { active: { opacity: "0.4" } },
  }),
};

const collisionDetection: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  if (hits.length) {
    const cardHit = hits.find(
      (hit) =>
        args.droppableContainers.find((item) => item.id === hit.id)?.data.current
          ?.type === "card"
    );
    return cardHit ? [cardHit] : [hits[0]];
  }
  return closestCorners(args);
};

function SwimlaneCell({
  column,
  lane,
  cards,
  allColumns,
  isDropTarget,
  justDroppedCardId,
  onEdit,
  onDelete,
  onDuplicate,
  onMoveTo,
  onQuickAdd,
}: {
  column: Column;
  lane: LaneId;
  cards: Card[];
  allColumns: Column[];
  isDropTarget: boolean;
  justDroppedCardId: string | null;
  onEdit: (columnId: string, card: Card) => void;
  onDelete: (columnId: string, cardId: string) => void;
  onDuplicate: (columnId: string, cardId: string) => void;
  onMoveTo: (
    columnId: string,
    cardId: string,
    targetColumnId: string,
    targetLane?: LaneId
  ) => void;
  onQuickAdd: (columnId: string, lane: LaneId) => void;
}) {
  const cellId = `cell::${lane}::${column.id}`;
  const { setNodeRef, isOver } = useDroppable({
    id: cellId,
    data: { type: "cell", columnId: column.id, lane },
  });
  const cardIds = useMemo(() => cards.map((card) => card.id), [cards]);

  return (
    <div
      ref={setNodeRef}
      data-testid={cellId}
      className={`swimlane-cell${isOver || isDropTarget ? " is-over" : ""}`}
    >
      <SortableContext items={cardIds} strategy={verticalListSortingStrategy}>
        {cards.map((card) => (
          <KanbanCard
            key={card.id}
            card={card}
            columnId={column.id}
            columnAccent={column.accent}
            allColumns={allColumns}
            showLaneBadge={false}
            justDropped={justDroppedCardId === card.id}
            onEdit={onEdit}
            onDelete={onDelete}
            onDuplicate={onDuplicate}
            onMoveTo={onMoveTo}
          />
        ))}
      </SortableContext>
      <button
        type="button"
        className="swimlane-cell-add"
        aria-label={`Add task to ${getLaneLabel(lane)} / ${column.title}`}
        onClick={() => onQuickAdd(column.id, lane)}
      >
        <Plus size={13} aria-hidden="true" />
        <span>Add</span>
      </button>
    </div>
  );
}

export function KanbanBoard({
  userId,
  boardOwnerId = userId,
  workspaceId = "",
  workspaces = [],
  onWorkspaceChange = () => {},
  userEmail = "",
  userName = "",
  onSignOut = () => {},
}: KanbanBoardProps) {
  const [board, dispatch] = useReducer(boardReducer, INITIAL_BOARD);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [workspaceMembers, setWorkspaceMembers] = useState<WorkspaceMember[]>([]);
  const [workspaceInvites, setWorkspaceInvites] = useState<WorkspaceInvite[]>([]);
  const [teamReady, setTeamReady] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "member">("member");
  const [inviteMessage, setInviteMessage] = useState("");
  const [teamError, setTeamError] = useState("");
  const [boardReady, setBoardReady] = useState(!boardOwnerId);
  const boardRowExistsRef = useRef(false);
  const [saveError, setSaveError] = useState("");
  const {
    preference: themePreference,
    resolvedTheme: theme,
    setPreference: setThemePreference,
    toggleTheme,
  } = useTheme();
  const { pushToast } = useToast();
  const [layout, setLayout] = useState<BoardLayout>("horizontal");
  const [page, setPage] = useState<WorkspacePage>("Overview");
  const [search, setSearch] = useState("");
  const [laneFilter, setLaneFilter] = useState<LaneId | "all">("all");
  const [priorityFilter, setPriorityFilter] = useState<
    NonNullable<Card["priority"]> | "all"
  >("all");
  const [collapsedLanes, setCollapsedLanes] = useState<Record<string, boolean>>({});
  const [activeMobileColId, setActiveMobileColId] = useState<string>(
    INITIAL_BOARD.columns[0]?.id ?? "col-backlog"
  );
  const [modal, setModal] = useState<ModalState>(null);
  const [projectForm, setProjectForm] = useState<ProjectForm | null>(null);
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [activeDrag, setActiveDrag] = useState<{
    card: Card;
    columnId: string;
    accent: AccentColor;
  } | null>(null);
  const [overColumnId, setOverColumnId] = useState<string | null>(null);
  const [overCellId, setOverCellId] = useState<string | null>(null);
  const [justDroppedCardId, setJustDroppedCardId] = useState<string | null>(null);
  const lastDragEndRef = useRef(0);
  const settledTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const boardScrollRef = useRef<HTMLDivElement>(null);
  const dndId = useId();

  const members = useMemo(() => getTeamMembers(board.columns), [board.columns]);
  const allCards = useMemo(
    () =>
      board.columns.flatMap((column) =>
        column.cards.map((card) => ({
          ...card,
          columnId: column.id,
          columnTitle: column.title,
        }))
      ),
    [board.columns]
  );
  const totalTasks = allCards.length;
  const doneTasks = board.columns.at(-1)?.cards.length ?? 0;
  const completion = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;

  const visibleBoard = useMemo<BoardState>(() => {
    const query = search.trim().toLowerCase();
    return {
      ...board,
      columns: board.columns.map((column) => ({
        ...column,
        cards: column.cards.filter((card) => {
          if (laneFilter !== "all" && getCardLane(card) !== laneFilter) {
            return false;
          }
          if (
            priorityFilter !== "all" &&
            (card.priority ?? "Medium") !== priorityFilter
          ) {
            return false;
          }
          if (query) {
            const haystack = `${card.title} ${card.details} ${card.assignee} ${getLaneLabel(getCardLane(card))} ${(card.labels ?? []).join(" ")}`.toLowerCase();
            if (!haystack.includes(query)) return false;
          }
          return true;
        }),
      })),
    };
  }, [board, search, laneFilter, priorityFilter]);

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const columnForCard = useCallback(
    (cardId: string) =>
      board.columns.find((column) =>
        column.cards.some((card) => card.id === cardId)
      )?.id ?? null,
    [board.columns]
  );

  const findCardTitle = useCallback(
    (cardId: string) =>
      board.columns
        .flatMap((column) => column.cards)
        .find((card) => card.id === cardId)?.title ?? "task",
    [board.columns]
  );

  const announcements = useMemo<Announcements>(
    () => ({
      onDragStart({ active }) {
        return `Picked up card ${findCardTitle(String(active.id))}.`;
      },
      onDragOver({ active, over }) {
        if (!over) return undefined;
        const overId = String(over.id);
        const colId = overId.startsWith("cell::")
          ? overId.split("::")[2]
          : board.columns.find((c) => c.id === overId)?.id ??
            columnForCard(overId);
        const colTitle =
          board.columns.find((c) => c.id === colId)?.title ?? "column";
        return `Card ${findCardTitle(String(active.id))} is over ${colTitle}.`;
      },
      onDragEnd({ active, over }) {
        if (!over) {
          return `Card ${findCardTitle(String(active.id))} was dropped back.`;
        }
        const overId = String(over.id);
        const colId = overId.startsWith("cell::")
          ? overId.split("::")[2]
          : board.columns.find((c) => c.id === overId)?.id ??
            columnForCard(overId);
        const colTitle =
          board.columns.find((c) => c.id === colId)?.title ?? "column";
        return `Card ${findCardTitle(String(active.id))} was moved to ${colTitle}.`;
      },
      onDragCancel({ active }) {
        return `Moving card ${findCardTitle(String(active.id))} was cancelled.`;
      },
    }),
    [board.columns, columnForCard, findCardTitle]
  );

  useEffect(() => {
    const client = supabase;
    if (!boardOwnerId || !client) return;
    let active = true;
    boardRowExistsRef.current = false;
    void (async () => {
      const { data, error } = await client
        .from("user_boards")
        .select("board")
        .eq("owner_id", boardOwnerId)
        .maybeSingle();
      if (!active) return;
      if (error) {
        setSaveError(`Could not load your board: ${error.message}`);
      } else if (data?.board) {
        boardRowExistsRef.current = true;
        const saved = data.board as Record<string, unknown>;
        const { board: migratedBoard, migrated, backup } = migrateBoard(
          saved,
          OLD_SAMPLE_ASSIGNEES
        );
        if (migrated && backup) {
          safeWriteStorage(BOARD_BACKUP_KEY, backup);
        }
        dispatch({ type: "REPLACE_BOARD", board: migratedBoard });
        setProjects(Array.isArray(saved.projects) ? (saved.projects as Project[]) : []);
        setActivities(
          Array.isArray(saved.activities)
            ? (saved.activities as ActivityEvent[])
            : []
        );
      }
      setBoardReady(true);
    })();
    return () => {
      active = false;
    };
  }, [boardOwnerId]);

  useEffect(() => {
    const client = supabase;
    // Never write to storage while actively dragging (write on drop).
    if (!boardOwnerId || !client || !boardReady || activeDrag !== null) return;
    const timer = window.setTimeout(() => {
      const payload = {
        board: {
          ...board,
          schemaVersion: BOARD_SCHEMA_VERSION,
          projects,
          activities,
        },
        updated_at: new Date().toISOString(),
      };
      const query = boardRowExistsRef.current
        ? client.from("user_boards").update(payload).eq("owner_id", boardOwnerId)
        : client.from("user_boards").upsert({ owner_id: boardOwnerId, ...payload });
      void query.then(({ error }) => {
        if (error) {
          const msg = `Could not save changes: ${error.message}`;
          setSaveError(msg);
          pushToast({ message: msg, variant: "error" });
        } else {
          boardRowExistsRef.current = true;
          setSaveError("");
        }
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [board, projects, activities, boardReady, boardOwnerId, activeDrag, pushToast]);

  useEffect(() => {
    const client = supabase;
    if (page !== "Team" || !workspaceId || !client) return;
    let active = true;
    void (async () => {
      const { data: memberRows, error: memberError } = await client
        .from("workspace_members")
        .select("user_id, role, joined_at")
        .eq("workspace_id", workspaceId);
      if (!active) return;
      if (memberError) {
        setTeamError(memberError.message);
      } else {
        const rows = (memberRows ?? []) as {
          user_id: string;
          role: string;
          joined_at: string;
        }[];
        const userIds = rows.map((row) => row.user_id);
        let profileMap = new Map<string, { email: string; full_name: string }>();
        if (userIds.length > 0) {
          const { data: profileRows, error: profileError } = await client
            .from("profiles")
            .select("user_id, email, full_name")
            .in("user_id", userIds);
          if (!active) return;
          if (profileError) {
            setTeamError(profileError.message);
          } else {
            profileMap = new Map(
              ((profileRows ?? []) as { user_id: string; email: string; full_name: string }[]).map(
                (p) => [p.user_id, { email: p.email, full_name: p.full_name }]
              )
            );
          }
        }
        setWorkspaceMembers(
          rows.map((row) => ({
            user_id: row.user_id,
            role: row.role,
            joined_at: row.joined_at,
            profiles: profileMap.get(row.user_id) ?? {
              email: row.user_id === userId ? userEmail : "",
              full_name: row.user_id === userId ? userName : "",
            },
          }))
        );
      }
      const myRole = workspaces.find((workspace) => workspace.id === workspaceId)?.role;
      if (myRole === "owner" || myRole === "admin") {
        const { data: invites, error: inviteError } = await client
          .from("workspace_invites")
          .select("id, invited_email, role, created_at")
          .eq("workspace_id", workspaceId)
          .eq("status", "pending")
          .order("created_at", { ascending: false });
        if (!active) return;
        if (inviteError) setTeamError(inviteError.message);
        else setWorkspaceInvites((invites ?? []) as WorkspaceInvite[]);
      } else setWorkspaceInvites([]);
      setTeamReady(true);
    })();
    return () => {
      active = false;
    };
  }, [page, workspaceId, workspaces, userId, userEmail, userName]);

  useEffect(() => {
    return () => {
      if (settledTimerRef.current !== null) {
        window.clearTimeout(settledTimerRef.current);
      }
    };
  }, []);

  const recordActivity = useCallback((summary: string) => {
    const id =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setActivities((current) =>
      [{ id, summary, at: new Date().toISOString() }, ...current].slice(0, 30)
    );
  }, []);

  function handleDragStart(event: DragStartEvent) {
    const id = String(event.active.id);
    for (const column of board.columns) {
      const card = column.cards.find((item) => item.id === id);
      if (card) {
        setActiveDrag({ card, columnId: column.id, accent: column.accent });
        setOverColumnId(column.id);
        break;
      }
    }
  }

  function handleDragOver(event: DragOverEvent) {
    if (!event.over) {
      setOverCellId(null);
      return;
    }
    const targetId = String(event.over.id);
    if (targetId.startsWith("cell::")) {
      const [, , colId] = targetId.split("::");
      setOverCellId(targetId);
      setOverColumnId(colId);
      return;
    }
    setOverCellId(null);
    const next =
      board.columns.find((column) => column.id === targetId)?.id ??
      columnForCard(targetId);
    setOverColumnId(next);
  }

  function handleDragEnd(event: DragEndEvent) {
    lastDragEndRef.current = Date.now();
    setActiveDrag(null);
    setOverColumnId(null);
    setOverCellId(null);
    const cardId = String(event.active.id);
    const rawOverId = event.over ? String(event.over.id) : "";
    if (!event.over || !rawOverId) return;

    let targetOverId = rawOverId;
    let targetLane: LaneId | undefined;
    if (rawOverId.startsWith("cell::")) {
      const [, lanePart, colPart] = rawOverId.split("::");
      targetLane = lanePart as LaneId;
      targetOverId = colPart;
    } else if (layout === "swimlanes") {
      const overCard = board.columns
        .flatMap((c) => c.cards)
        .find((c) => c.id === rawOverId);
      if (overCard) {
        targetLane = getCardLane(overCard);
      }
    }

    if (cardId !== targetOverId || targetLane) {
      const title = findCardTitle(cardId);
      const from = columnForCard(cardId);
      const to =
        board.columns.find((column) => column.id === targetOverId)?.id ??
        columnForCard(targetOverId);
      dispatch({
        type: "MOVE_CARD",
        activeId: cardId,
        overId: targetOverId,
        targetLane,
      });
      setJustDroppedCardId(cardId);
      if (settledTimerRef.current !== null)
        window.clearTimeout(settledTimerRef.current);
      settledTimerRef.current = window.setTimeout(
        () => setJustDroppedCardId(null),
        220
      );
      if (title && from && to && from !== to) {
        recordActivity(
          `Moved “${title}” to ${
            board.columns.find((column) => column.id === to)?.title ??
            "another column"
          }`
        );
      }
    }
  }

  const openEdit = useCallback((columnId: string, card: Card) => {
    if (Date.now() - lastDragEndRef.current > 150) {
      setModal({ mode: "edit", columnId, card });
    }
  }, []);

  const deleteCard = useCallback(
    (columnId: string, cardId: string): boolean => {
      const col = board.columns.find((column) => column.id === columnId);
      if (!col) return false;
      const index = col.cards.findIndex((card) => card.id === cardId);
      if (index === -1) return false;
      const deletedCard = col.cards[index];

      dispatch({ type: "DELETE_CARD", columnId, cardId });
      recordActivity(`Deleted task “${deletedCard.title}”`);
      pushToast({
        message: `Deleted “${deletedCard.title}”`,
        variant: "info",
        durationMs: 6000,
        action: {
          label: "Undo",
          onClick: () => {
            dispatch({
              type: "RESTORE_CARD",
              columnId,
              card: deletedCard,
              index,
            });
            recordActivity(`Restored task “${deletedCard.title}”`);
          },
        },
      });
      return true;
    },
    [board.columns, pushToast, recordActivity]
  );

  const duplicateCard = useCallback(
    (columnId: string, cardId: string) => {
      const title = findCardTitle(cardId);
      dispatch({ type: "DUPLICATE_CARD", columnId, cardId });
      recordActivity(`Duplicated task “${title}”`);
      pushToast({ message: `Duplicated “${title}”`, variant: "success" });
    },
    [findCardTitle, pushToast, recordActivity]
  );

  const moveCardTo = useCallback(
    (
      columnId: string,
      cardId: string,
      targetColumnId: string,
      targetLane?: LaneId
    ) => {
      const title = findCardTitle(cardId);
      const targetColTitle =
        board.columns.find((c) => c.id === targetColumnId)?.title ?? "column";
      dispatch({
        type: "MOVE_CARD_TO",
        columnId,
        cardId,
        targetColumnId,
        targetLane,
      });
      const detail =
        targetColumnId !== columnId
          ? `Moved “${title}” to ${targetColTitle}`
          : `Moved “${title}” to ${getLaneLabel(targetLane ?? "general")} lane`;
      recordActivity(detail);
      pushToast({ message: detail, variant: "info" });
    },
    [board.columns, findCardTitle, pushToast, recordActivity]
  );

  const renameColumn = useCallback(
    (columnId: string, title: string) => {
      dispatch({ type: "RENAME_COLUMN", columnId, title });
      recordActivity(`Renamed a board column to “${title}”`);
      pushToast({ message: `Column renamed to “${title}”`, variant: "info" });
    },
    [pushToast, recordActivity]
  );

  const addCardInline = useCallback(
    (
      columnId: string,
      title: string,
      details: string,
      assignee: string,
      lane?: LaneId
    ) => {
      dispatch({ type: "ADD_CARD", columnId, title, details, assignee, lane });
      recordActivity(`Created task “${title}”`);
      pushToast({ message: `Created task “${title}”`, variant: "success" });
    },
    [pushToast, recordActivity]
  );

  async function handleExportJson() {
    const { buildBoardExportJson, triggerJsonDownload } = await import(
      "@/lib/boardIO"
    );
    const json = buildBoardExportJson(board, projects);
    const date = new Date().toISOString().slice(0, 10);
    triggerJsonDownload(`orisis-kanban-${date}.json`, json);
    pushToast({ message: "Exported board to JSON.", variant: "success" });
  }

  async function handleImportFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const { parseBoardImportJson } = await import("@/lib/boardIO");
      const result = parseBoardImportJson(text);
      if (!result.ok) {
        pushToast({ message: result.error, variant: "error" });
        return;
      }
      setPendingImport({
        board: result.board,
        projects: result.projects,
        cardCount: result.cardCount,
        columnCount: result.columnCount,
        fileName: file.name,
      });
    } catch {
      pushToast({
        message: "Could not read that file. Please try again.",
        variant: "error",
      });
    }
  }

  function confirmImport() {
    if (!pendingImport) return;
    safeWriteStorage(
      BOARD_BACKUP_KEY,
      JSON.stringify({ board, projects, backedUpAt: new Date().toISOString() })
    );
    dispatch({ type: "REPLACE_BOARD", board: pendingImport.board });
    if (pendingImport.projects.length > 0) {
      setProjects(pendingImport.projects);
    }
    recordActivity(`Imported board from ${pendingImport.fileName}`);
    pushToast({
      message: `Imported ${pendingImport.cardCount} cards across ${pendingImport.columnCount} columns.`,
      variant: "success",
    });
    setPendingImport(null);
  }

  function jumpToColumn(columnId: string) {
    setActiveMobileColId(columnId);
    const el = document.getElementById(`board-col-${columnId}`);
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
    }
  }

  async function sendWorkspaceInvite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !workspaceId || !userId) return;
    setTeamError("");
    setInviteMessage("");
    const targetEmail = inviteEmail.trim().toLowerCase();
    if (targetEmail === userEmail.toLowerCase()) {
      setTeamError("You already belong to this workspace.");
      return;
    }
    const existingInvite = workspaceInvites.find(
      (invite) => invite.invited_email.toLowerCase() === targetEmail
    );
    let inviteRecord = existingInvite ?? null;
    let isNewInvite = false;

    if (!inviteRecord) {
      const { data, error } = await supabase
        .from("workspace_invites")
        .insert({
          workspace_id: workspaceId,
          invited_email: targetEmail,
          role: inviteRole,
          created_by: userId,
        })
        .select("id, invited_email, role, created_at")
        .single();
      if (error || !data) {
        setTeamError(error?.message ?? "The invitation could not be created.");
        return;
      }
      inviteRecord = data as WorkspaceInvite;
      isNewInvite = true;
    }

    const { error: emailError } = await supabase.auth.signInWithOtp({
      email: targetEmail,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: getAuthRedirectUrl(`/?invite=${inviteRecord.id}`),
      },
    });
    if (emailError) {
      if (isNewInvite) {
        await supabase.from("workspace_invites").delete().eq("id", inviteRecord.id);
      }
      setTeamError(emailError.message);
      return;
    }
    if (isNewInvite) {
      setWorkspaceInvites((current) => [inviteRecord, ...current]);
    }
    const sentMsg = `Invitation email sent to ${targetEmail}.`;
    setInviteMessage(sentMsg);
    pushToast({ message: sentMsg, variant: "success" });
    setInviteEmail("");
  }

  async function changeMemberRole(memberId: string, role: "admin" | "member") {
    if (!supabase || !workspaceId) return;
    const { error } = await supabase
      .from("workspace_members")
      .update({ role })
      .eq("workspace_id", workspaceId)
      .eq("user_id", memberId);
    if (error) setTeamError(error.message);
    else
      setWorkspaceMembers((current) =>
        current.map((member) =>
          member.user_id === memberId ? { ...member, role } : member
        )
      );
  }

  async function removeWorkspaceMember(memberId: string) {
    if (
      !supabase ||
      !workspaceId ||
      !window.confirm("Remove this member from the workspace?")
    )
      return;
    const { error } = await supabase
      .from("workspace_members")
      .delete()
      .eq("workspace_id", workspaceId)
      .eq("user_id", memberId);
    if (error) setTeamError(error.message);
    else
      setWorkspaceMembers((current) =>
        current.filter((member) => member.user_id !== memberId)
      );
  }

  async function cancelWorkspaceInvite(inviteId: string) {
    if (!supabase || !window.confirm("Cancel this invitation?")) return;
    const { error } = await supabase
      .from("workspace_invites")
      .delete()
      .eq("id", inviteId);
    if (error) setTeamError(error.message);
    else
      setWorkspaceInvites((current) =>
        current.filter((invite) => invite.id !== inviteId)
      );
  }

  function saveProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectForm?.name.trim()) return;
    const isEdit = Boolean(projectForm.id);
    const project: Project = {
      ...projectForm,
      id: projectForm.id ?? crypto.randomUUID(),
    };
    setProjects((current) =>
      isEdit
        ? current.map((item) => (item.id === project.id ? project : item))
        : [...current, project]
    );
    const actionLabel = `${isEdit ? "Updated" : "Created"} project “${project.name}”`;
    recordActivity(actionLabel);
    pushToast({ message: actionLabel, variant: "success" });
    setProjectForm(null);
  }

  if (!boardReady) {
    return (
      <main className="auth-page">
        <section className="auth-card auth-skeleton">
          <div className="skeleton-block" />
          <div className="skeleton-block short" />
          <div className="skeleton-block" />
        </section>
      </main>
    );
  }

  const assigneeChoices = Array.from(
    new Set(
      [
        userName || userEmail.split("@")[0],
        ...members.map((member) => member.name),
      ].filter(Boolean)
    )
  );
  const createTask = () =>
    setModal({
      mode: "create",
      columnId: board.columns[0]?.id ?? "col-backlog",
      lane: laneFilter === "all" ? "general" : laneFilter,
    });

  const activeFilters =
    laneFilter !== "all" || priorityFilter !== "all" || search.trim().length > 0;

  return (
    <WorkspaceChrome
      activePage={page}
      onNavigate={setPage}
      userName={userName}
      userEmail={userEmail}
      workspaces={workspaces}
      activeWorkspaceId={workspaceId}
      onWorkspaceChange={onWorkspaceChange}
      onSignOut={onSignOut}
      theme={theme}
      onToggleTheme={(origin) => toggleTheme({ originElement: origin })}
      searchValue={search}
      onSearchChange={setSearch}
      onCreateTask={createTask}
    >
      {saveError && (
        <p role="status" className="save-error">
          {saveError}
        </p>
      )}

      {page === "Overview" && (
        <OverviewPage
          userName={userName || userEmail.split("@")[0]}
          total={totalTasks}
          done={doneTasks}
          pending={totalTasks - doneTasks}
          completion={completion}
          columns={board.columns.map((column) => ({
            title: column.title,
            count: column.cards.length,
          }))}
          projects={projects}
          cards={allCards}
          activities={activities}
        />
      )}

      {page === "Kanban Board" && (
        <section className="board-page">
          <div className="board-toolbar">
            <div>
              <h1>Kanban Board</h1>
              <p>Sticky notes and swimlanes — drag, tap, or use Move to…</p>
            </div>
            <div className="board-toolbar-controls">
              <div
                className="board-layout-toggle"
                role="group"
                aria-label="Board view"
              >
                <button
                  type="button"
                  aria-pressed={layout === "horizontal"}
                  onClick={() => setLayout("horizontal")}
                >
                  Board
                </button>
                <button
                  type="button"
                  aria-pressed={layout === "swimlanes"}
                  onClick={() => setLayout("swimlanes")}
                >
                  Swimlanes
                </button>
                <button
                  type="button"
                  aria-pressed={layout === "vertical"}
                  onClick={() => setLayout("vertical")}
                >
                  List
                </button>
              </div>
              <div className="board-io-buttons">
                <button
                  type="button"
                  className="task-row-action"
                  onClick={() => void handleExportJson()}
                >
                  <Download size={14} aria-hidden="true" />
                  <span>Export</span>
                </button>
                <button
                  type="button"
                  className="task-row-action"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={14} aria-hidden="true" />
                  <span>Import</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  aria-label="Import board JSON file"
                  onChange={(e) => void handleImportFile(e)}
                />
              </div>
            </div>
          </div>

          <div className="board-filters" aria-label="Filter tasks">
            <label className="board-filter-select">
              <span>Lane</span>
              <select
                value={laneFilter}
                onChange={(e) =>
                  setLaneFilter(e.target.value as LaneId | "all")
                }
              >
                <option value="all">All lanes</option>
                {LANES.map((lane) => (
                  <option key={lane.id} value={lane.id}>
                    {lane.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="board-filter-select">
              <span>Priority</span>
              <select
                value={priorityFilter}
                onChange={(e) =>
                  setPriorityFilter(
                    e.target.value as NonNullable<Card["priority"]> | "all"
                  )
                }
              >
                <option value="all">All priorities</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </label>
            {activeFilters && (
              <button
                type="button"
                className="task-row-action"
                onClick={() => {
                  setLaneFilter("all");
                  setPriorityFilter("all");
                  setSearch("");
                }}
              >
                Clear filters
              </button>
            )}
          </div>

          {layout === "horizontal" && (
            <nav
              className="mobile-status-tabs"
              aria-label="Jump to column"
            >
              {visibleBoard.columns.map((column) => (
                <button
                  key={column.id}
                  type="button"
                  aria-current={activeMobileColId === column.id ? "true" : undefined}
                  onClick={() => jumpToColumn(column.id)}
                  className={`mobile-status-tab${
                    activeMobileColId === column.id ? " is-active" : ""
                  }`}
                >
                  <span>{column.title}</span>
                  <b>{column.cards.length}</b>
                </button>
              ))}
            </nav>
          )}

          <DndContext
            id={dndId}
            sensors={sensors}
            collisionDetection={collisionDetection}
            accessibility={{ announcements }}
            autoScroll={{ threshold: { x: 0.15, y: 0.15 }, acceleration: 12 }}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
            onDragCancel={() => {
              setActiveDrag(null);
              setOverColumnId(null);
              setOverCellId(null);
            }}
          >
            {layout === "swimlanes" ? (
              <div
                className="swimlanes-scroll"
                data-testid="board-columns"
                data-dragging={activeDrag ? "true" : "false"}
              >
                <div
                  className="swimlanes-matrix"
                  style={{
                    gridTemplateColumns: `144px repeat(${visibleBoard.columns.length}, minmax(190px, 1fr))`,
                  }}
                >
                  <div className="swimlane-corner">Lane / Status</div>
                  {visibleBoard.columns.map((column) => (
                    <div key={column.id} className="swimlane-col-head">
                      <span>{column.title}</span>
                      <b>{column.cards.length}</b>
                    </div>
                  ))}
                  {LANES.filter(
                    (l) => laneFilter === "all" || l.id === laneFilter
                  ).map((lane) => {
                    const isCollapsed = Boolean(collapsedLanes[lane.id]);
                    const laneCount = visibleBoard.columns.reduce(
                      (sum, col) =>
                        sum +
                        col.cards.filter((c) => getCardLane(c) === lane.id)
                          .length,
                      0
                    );
                    return (
                      <div key={lane.id} className="swimlane-row-group">
                        <button
                          type="button"
                          className="swimlane-row-label"
                          style={{ backgroundColor: lane.bgVar }}
                          aria-expanded={!isCollapsed}
                          onClick={() =>
                            setCollapsedLanes((prev) => ({
                              ...prev,
                              [lane.id]: !prev[lane.id],
                            }))
                          }
                        >
                          {isCollapsed ? (
                            <ChevronRight size={15} aria-hidden="true" />
                          ) : (
                            <ChevronDown size={15} aria-hidden="true" />
                          )}
                          <span>{lane.label}</span>
                          <b>{laneCount}</b>
                        </button>
                        {!isCollapsed &&
                          visibleBoard.columns.map((column) => {
                            const cellCards = column.cards.filter(
                              (c) => getCardLane(c) === lane.id
                            );
                            const cellId = `cell::${lane.id}::${column.id}`;
                            return (
                              <SwimlaneCell
                                key={cellId}
                                column={column}
                                lane={lane.id}
                                cards={cellCards}
                                allColumns={board.columns}
                                isDropTarget={
                                  activeDrag !== null && overCellId === cellId
                                }
                                justDroppedCardId={justDroppedCardId}
                                onEdit={openEdit}
                                onDelete={deleteCard}
                                onDuplicate={duplicateCard}
                                onMoveTo={moveCardTo}
                                onQuickAdd={(colId, targetLane) =>
                                  setModal({
                                    mode: "create",
                                    columnId: colId,
                                    lane: targetLane,
                                  })
                                }
                              />
                            );
                          })}
                        {isCollapsed && (
                          <div
                            className="swimlane-collapsed-bar"
                            style={{
                              gridColumn: `2 / span ${visibleBoard.columns.length}`,
                            }}
                          >
                            {laneCount} card{laneCount === 1 ? "" : "s"} hidden
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div
                ref={boardScrollRef}
                data-testid="board-columns"
                data-dragging={activeDrag ? "true" : "false"}
                className={
                  layout === "vertical"
                    ? "board-columns-list"
                    : "board-columns-track"
                }
              >
                {visibleBoard.columns.map((column) => (
                  <KanbanColumn
                    key={column.id}
                    column={column}
                    allColumns={board.columns}
                    teamNames={assigneeChoices}
                    layout={layout}
                    isDropTarget={
                      activeDrag !== null &&
                      overColumnId === column.id &&
                      activeDrag.columnId !== column.id
                    }
                    justDroppedCardId={justDroppedCardId}
                    highlightedMember={null}
                    showLaneBadge
                    onRenameColumn={renameColumn}
                    onAddCard={addCardInline}
                    onEditCard={openEdit}
                    onDeleteCard={deleteCard}
                    onDuplicateCard={duplicateCard}
                    onMoveCardTo={moveCardTo}
                  />
                ))}
              </div>
            )}

            <DragOverlay dropAnimation={dropAnimation}>
              {activeDrag ? (
                <KanbanCard
                  card={activeDrag.card}
                  columnId={activeDrag.columnId}
                  columnAccent={activeDrag.accent}
                  onEdit={() => {}}
                  onDelete={() => {}}
                  isOverlay
                />
              ) : null}
            </DragOverlay>
          </DndContext>

          <button
            type="button"
            className="mobile-fab"
            aria-label="Add task"
            onClick={createTask}
          >
            <Plus size={20} aria-hidden="true" />
            <span>Add task</span>
          </button>
        </section>
      )}

      {page === "My Tasks" && (
        <TasksPage
          cards={allCards.filter((card) =>
            `${card.title} ${card.details}`
              .toLowerCase()
              .includes(search.trim().toLowerCase())
          )}
          onEdit={openEdit}
          onDelete={deleteCard}
        />
      )}

      {page === "Projects" && (
        <ProjectsPage
          projects={projects}
          cards={allCards}
          search={search}
          onCreate={() =>
            setProjectForm({
              name: "",
              description: "",
              status: "Planning",
              startDate: new Date().toISOString().slice(0, 10),
              deadline: "",
            })
          }
          onEdit={(project) => setProjectForm(project)}
          onDelete={(id) => {
            if (window.confirm("Delete this project?")) {
              setProjects((current) =>
                current.filter((project) => project.id !== id)
              );
              dispatch({
                type: "REPLACE_BOARD",
                board: {
                  ...board,
                  columns: board.columns.map((column) => ({
                    ...column,
                    cards: column.cards.map((card) =>
                      card.projectId === id
                        ? { ...card, projectId: undefined }
                        : card
                    ),
                  })),
                },
              });
              recordActivity("Deleted a project");
            }
          }}
        />
      )}

      {page === "Calendar" && <CalendarPage projects={projects} cards={allCards} />}

      {page === "Team" && (
        <TeamPage
          currentUserId={userId ?? ""}
          role={
            workspaces.find((workspace) => workspace.id === workspaceId)?.role ??
            "owner"
          }
          members={workspaceMembers}
          invites={workspaceInvites}
          ready={teamReady}
          error={teamError}
          message={inviteMessage}
          inviteEmail={inviteEmail}
          inviteRole={inviteRole}
          onInviteEmail={setInviteEmail}
          onInviteRole={setInviteRole}
          onInvite={sendWorkspaceInvite}
          onRoleChange={changeMemberRole}
          onRemoveMember={removeWorkspaceMember}
          onCancelInvite={cancelWorkspaceInvite}
        />
      )}

      {page === "Activity" && <ActivityPage activities={activities} />}

      {page === "Reports" && (
        <ReportsPage
          columns={board.columns.map((column) => ({
            title: column.title,
            count: column.cards.length,
          }))}
          total={totalTasks}
          completion={completion}
        />
      )}

      {page === "Settings" && (
        <SettingsPage
          themePreference={themePreference}
          onThemePreferenceChange={(next, origin) =>
            setThemePreference(next, { originElement: origin })
          }
          name={userName}
          email={userEmail}
        />
      )}

      {page === "Help & Support" && <HelpPage />}

      {modal && (
        <CardModal
          mode={modal.mode}
          columns={board.columns}
          projects={projects}
          initialColumnId={modal.columnId}
          initialLane={modal.mode === "create" ? modal.lane : undefined}
          card={modal.mode === "edit" ? modal.card : undefined}
          teamNames={assigneeChoices.length ? assigneeChoices : ["Unassigned"]}
          onClose={() => setModal(null)}
          onSave={({
            title,
            details,
            assignee,
            targetColumnId,
            priority,
            dueDate,
            labels,
            projectId,
            lane,
            noteColor,
          }) => {
            if (modal.mode === "create") {
              dispatch({
                type: "ADD_CARD",
                columnId: targetColumnId,
                title,
                details,
                assignee,
                priority,
                dueDate,
                labels,
                projectId,
                lane,
                noteColor,
                id: createCardId(),
              });
              recordActivity(`Created task “${title}”`);
              pushToast({
                message: `Created task “${title}”`,
                variant: "success",
              });
            } else {
              dispatch({
                type: "UPDATE_CARD",
                columnId: modal.columnId,
                cardId: modal.card.id,
                targetColumnId,
                title,
                details,
                assignee,
                priority,
                dueDate,
                labels,
                projectId,
                lane,
                noteColor,
              });
              recordActivity(`Updated task “${title}”`);
              pushToast({
                message: `Updated task “${title}”`,
                variant: "success",
              });
            }
            setModal(null);
          }}
          onDelete={
            modal.mode === "edit"
              ? () => {
                  if (deleteCard(modal.columnId, modal.card.id)) setModal(null);
                }
              : undefined
          }
          onDuplicate={
            modal.mode === "edit"
              ? () => {
                  duplicateCard(modal.columnId, modal.card.id);
                  setModal(null);
                }
              : undefined
          }
        />
      )}

      {projectForm && (
        <ProjectDialog
          value={projectForm}
          onChange={setProjectForm}
          onClose={() => setProjectForm(null)}
          onSubmit={saveProject}
        />
      )}

      {pendingImport && (
        <ImportConfirmDialog
          pending={pendingImport}
          onCancel={() => setPendingImport(null)}
          onConfirm={confirmImport}
        />
      )}
    </WorkspaceChrome>
  );
}

function PageHeading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

function OverviewPage({
  userName,
  total,
  done,
  pending,
  completion,
  columns,
  projects,
  cards,
  activities,
}: {
  userName: string;
  total: number;
  done: number;
  pending: number;
  completion: number;
  columns: { title: string; count: number }[];
  projects: Project[];
  cards: (Card & { columnId: string; columnTitle: string })[];
  activities: ActivityEvent[];
}) {
  const deadlines = [
    ...cards
      .filter((card) => card.dueDate)
      .map((card) => ({
        id: card.id,
        title: card.title,
        date: card.dueDate!,
        overdue: isCardOverdue(card),
      })),
    ...projects
      .filter((project) => project.deadline)
      .map((project) => ({
        id: project.id,
        title: project.name,
        date: project.deadline,
        overdue: false,
      })),
  ]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 4);

  return (
    <>
      <PageHeading
        title={`Welcome back, ${userName}`}
        subtitle="Here's what's happening with your workspace."
      />
      <div className="dashboard-grid">
        <StatCard
          label="Total projects"
          value={projects.length}
          icon={<FolderKanban size={16} />}
        />
        <StatCard
          label="Total tasks"
          value={total}
          icon={<ListTodo size={16} />}
        />
        <StatCard
          label="Completed tasks"
          value={done}
          icon={<Check size={16} />}
        />
        <StatCard
          label="Pending tasks"
          value={pending}
          icon={<Activity size={16} />}
        />
      </div>
      <div className="dashboard-panels">
        <section className="dashboard-panel">
          <h2 className="panel-title">
            Task completion <small>{completion}% complete</small>
          </h2>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${completion}%` }} />
          </div>
          <div className="status-summary" style={{ marginTop: 20 }}>
            {columns.map((column) => (
              <div className="status-row" key={column.title}>
                <i className="status-dot" />
                <span>{column.title}</span>
                <b>{column.count}</b>
              </div>
            ))}
          </div>
        </section>
        <section className="dashboard-panel">
          <h2 className="panel-title">
            Projects <small>{projects.length} total</small>
          </h2>
          {projects.length ? (
            projects.slice(0, 4).map((project) => (
              <ProjectLine
                key={project.id}
                project={project}
                taskCount={
                  cards.filter((card) => card.projectId === project.id).length
                }
              />
            ))
          ) : (
            <div className="inline-empty">
              <div className="empty-icon">
                <FolderKanban size={18} />
              </div>
              <strong>No projects yet</strong>
              <span>
                Create a project to start tracking delivery dates and progress.
              </span>
            </div>
          )}
        </section>
      </div>
      <div className="dashboard-panels">
        <section className="dashboard-panel">
          <h2 className="panel-title">Upcoming deadlines</h2>
          {deadlines.length ? (
            deadlines.map((item) => (
              <div className="project-line" key={item.id}>
                {item.overdue ? (
                  <AlertTriangle size={14} className="overdue-icon" />
                ) : (
                  <CalendarDays size={14} className="calendar-icon" />
                )}
                <span>{item.title}</span>
                <small>
                  {item.overdue ? "Overdue · " : ""}
                  {new Date(`${item.date}T12:00:00`).toLocaleDateString()}
                </small>
              </div>
            ))
          ) : (
            <div className="inline-empty">
              <strong>No deadlines scheduled</strong>
              <span>Add a due date to a task or a deadline to a project.</span>
            </div>
          )}
        </section>
        <section className="dashboard-panel">
          <h2 className="panel-title">Recent activity</h2>
          {activities.length ? (
            activities
              .slice(0, 4)
              .map((event) => <ActivityLine key={event.id} event={event} />)
          ) : (
            <div className="inline-empty">
              <Activity size={17} />
              <strong>No activity recorded</strong>
              <span>Changes to tasks and projects will appear here.</span>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <article className="stat-card">
      <div className="stat-card-top">
        <span>{label}</span>
        <i className="stat-card-icon">{icon}</i>
      </div>
      <strong>{value}</strong>
    </article>
  );
}

function TasksPage({
  cards,
  onEdit,
  onDelete,
}: {
  cards: (Card & { columnId: string; columnTitle: string })[];
  onEdit: (columnId: string, card: Card) => void;
  onDelete: (columnId: string, cardId: string) => void;
}) {
  return (
    <>
      <PageHeading
        title="My Tasks"
        subtitle={`${cards.length} task${cards.length === 1 ? "" : "s"} match your search.`}
      />
      {cards.length ? (
        <div className="task-list">
          {cards.map((card) => {
            const overdue = isCardOverdue(card);
            return (
              <article key={card.id} className="task-row">
                <span className="task-status-dot" />
                <button
                  type="button"
                  className="task-row-title"
                  onClick={() => onEdit(card.columnId, card)}
                >
                  {card.title}
                  <small>{card.details}</small>
                </button>
                <span className="note-badge note-lane">
                  {getLaneLabel(getCardLane(card))}
                </span>
                <span
                  className={`priority-chip priority-${(
                    card.priority ?? "Medium"
                  ).toLowerCase()}`}
                >
                  {card.priority ?? "Medium"}
                </span>
                {card.dueDate && (
                  <time
                    className={`task-status-label${overdue ? " is-overdue" : ""}`}
                    dateTime={card.dueDate}
                  >
                    {overdue ? "Overdue · " : ""}
                    {new Date(`${card.dueDate}T12:00:00`).toLocaleDateString()}
                  </time>
                )}
                <span className="task-status-label">{card.columnTitle}</span>
                <button
                  type="button"
                  className="task-row-action"
                  onClick={() => onEdit(card.columnId, card)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="task-row-action danger"
                  onClick={() => onDelete(card.columnId, card.id)}
                >
                  Delete
                </button>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyPage
          icon={<ListTodo size={18} />}
          title="No tasks found"
          text="Try another search or create a task from the top bar."
        />
      )}
    </>
  );
}

function ProjectsPage({
  projects,
  cards,
  search,
  onCreate,
  onEdit,
  onDelete,
}: {
  projects: Project[];
  cards: (Card & { columnId: string })[];
  search: string;
  onCreate: () => void;
  onEdit: (project: Project) => void;
  onDelete: (id: string) => void;
}) {
  const [filter, setFilter] = useState("All");
  const [openId, setOpenId] = useState<string | null>(null);
  const filtered = projects.filter(
    (project) =>
      (filter === "All" || project.status === filter) &&
      `${project.name} ${project.description}`
        .toLowerCase()
        .includes(search.trim().toLowerCase())
  );
  const action = (
    <button type="button" className="page-primary-button" onClick={onCreate}>
      <Plus size={15} />
      New project
    </button>
  );
  return (
    <>
      <PageHeading
        title="Projects"
        subtitle="Plan initiatives and keep work moving toward its deadline."
        action={action}
      />
      {projects.length > 0 && (
        <div className="filter-chips" role="group" aria-label="Filter projects">
          {["All", "Planning", "Active", "Completed"].map((item) => (
            <button
              type="button"
              key={item}
              aria-pressed={filter === item}
              onClick={() => setFilter(item)}
            >
              {item}
            </button>
          ))}
        </div>
      )}
      {filtered.length ? (
        <div className="projects-grid">
          {filtered.map((project) => {
            const projectTasks = cards.filter(
              (card) => card.projectId === project.id
            );
            const complete = projectTasks.filter(
              (card) => card.columnId === "col-done"
            ).length;
            const progress = projectTasks.length
              ? Math.round((complete / projectTasks.length) * 100)
              : 0;
            const expanded = openId === project.id;
            return (
              <article className="project-card" key={project.id}>
                <div className="project-card-top">
                  <span
                    className={`project-status status-${project.status.toLowerCase()}`}
                  >
                    {project.status}
                  </span>
                  <button
                    type="button"
                    className="task-row-action"
                    onClick={() => onEdit(project)}
                  >
                    Edit
                  </button>
                </div>
                <button
                  type="button"
                  className="project-name-button"
                  aria-expanded={expanded}
                  onClick={() => setOpenId(expanded ? null : project.id)}
                >
                  {project.name}
                </button>
                <p>{project.description || "No description added."}</p>
                <div className="project-meta">
                  <span>{projectTasks.length} tasks</span>
                  <span>{progress}% complete</span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="project-meta">
                  <span>Start {project.startDate || "Not set"}</span>
                  <span>Due {project.deadline || "No deadline"}</span>
                </div>
                {expanded && (
                  <div className="project-details">
                    {projectTasks.length ? (
                      projectTasks.map((card) => (
                        <span key={card.id}>{card.title}</span>
                      ))
                    ) : (
                      <span>No tasks linked to this project yet.</span>
                    )}
                  </div>
                )}
                <button
                  type="button"
                  className="task-row-action danger"
                  onClick={() => onDelete(project.id)}
                >
                  Delete project
                </button>
              </article>
            );
          })}
        </div>
      ) : projects.length ? (
        <EmptyPage
          icon={<FolderKanban size={18} />}
          title="No matching projects"
          text="Try another search or project status."
        />
      ) : (
        <EmptyPage
          icon={<FolderKanban size={18} />}
          title="Create your first project"
          text="Projects help you group work and keep delivery dates visible."
        />
      )}
    </>
  );
}

function CalendarPage({
  projects,
  cards,
}: {
  projects: Project[];
  cards: Card[];
}) {
  const deadlines = [
    ...projects
      .filter((project) => project.deadline)
      .map((project) => ({
        id: project.id,
        title: project.name,
        date: project.deadline,
        type: "Project",
      })),
    ...cards
      .filter((card) => card.dueDate)
      .map((card) => ({
        id: card.id,
        title: card.title,
        date: card.dueDate!,
        type: "Task",
      })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <>
      <PageHeading
        title="Calendar"
        subtitle="Upcoming project and task deadlines."
      />
      {deadlines.length ? (
        <div className="task-list">
          {deadlines.map((item) => (
            <div className="task-row" key={`${item.type}-${item.id}`}>
              <CalendarDays size={17} className="calendar-icon" />
              <strong className="task-row-title">{item.title}</strong>
              <span className="task-status-label">{item.type}</span>
              <span className="task-status-label">
                {new Date(`${item.date}T12:00:00`).toLocaleDateString()}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <EmptyPage
          icon={<CalendarDays size={18} />}
          title="No upcoming deadlines"
          text="Add a due date to a task or project and it will show up here."
        />
      )}
    </>
  );
}

function ActivityPage({ activities }: { activities: ActivityEvent[] }) {
  return (
    <>
      <PageHeading
        title="Activity"
        subtitle="Recent changes in your workspace."
      />
      {activities.length ? (
        <div className="task-list">
          {activities.map((event) => (
            <ActivityLine key={event.id} event={event} />
          ))}
        </div>
      ) : (
        <EmptyPage
          icon={<Activity size={18} />}
          title="No activity yet"
          text="Changes to tasks and projects will appear here."
        />
      )}
    </>
  );
}

function ActivityLine({ event }: { event: ActivityEvent }) {
  return (
    <div className="activity-line">
      <span className="activity-indicator" />
      <span>{event.summary}</span>
      <time dateTime={event.at}>{new Date(event.at).toLocaleString()}</time>
    </div>
  );
}

function TeamPage({
  currentUserId,
  role,
  members,
  invites,
  ready,
  error,
  message,
  inviteEmail,
  inviteRole,
  onInviteEmail,
  onInviteRole,
  onInvite,
  onRoleChange,
  onRemoveMember,
  onCancelInvite,
}: {
  currentUserId: string;
  role: string;
  members: WorkspaceMember[];
  invites: WorkspaceInvite[];
  ready: boolean;
  error: string;
  message: string;
  inviteEmail: string;
  inviteRole: "admin" | "member";
  onInviteEmail: (email: string) => void;
  onInviteRole: (role: "admin" | "member") => void;
  onInvite: (event: React.FormEvent<HTMLFormElement>) => void;
  onRoleChange: (memberId: string, role: "admin" | "member") => void;
  onRemoveMember: (memberId: string) => void;
  onCancelInvite: (inviteId: string) => void;
}) {
  const canManage = role === "owner" || role === "admin";
  return (
    <>
      <PageHeading
        title="Team"
        subtitle="Manage workspace members and email invitations."
      />
      {error && (
        <p className="team-error" role="alert">
          {error}
        </p>
      )}
      {canManage && (
        <section className="settings-section">
          <h2>Invite by email</h2>
          <form className="invite-form" onSubmit={onInvite}>
            <label>
              Email address
              <input
                required
                type="email"
                value={inviteEmail}
                onChange={(event) => onInviteEmail(event.target.value)}
                placeholder="name@example.com"
              />
            </label>
            <label>
              Role
              <select
                value={inviteRole}
                onChange={(event) =>
                  onInviteRole(event.target.value as "admin" | "member")
                }
              >
                <option value="member">Member</option>
                {role === "owner" && <option value="admin">Admin</option>}
              </select>
            </label>
            <button className="page-primary-button" type="submit">
              <Plus size={14} />
              Send invite
            </button>
          </form>
          {message && (
            <p className="invite-message" role="status">
              {message}
            </p>
          )}
        </section>
      )}
      <section className="settings-section">
        <h2>
          Workspace members <small className="member-count">{members.length}</small>
        </h2>
        {!ready ? (
          <div className="team-loading">Loading members…</div>
        ) : members.length ? (
          <div className="member-list">
            {members.map((member) => {
              const memberName =
                member.profiles.full_name || member.profiles.email.split("@")[0];
              const isSelf = member.user_id === currentUserId;
              return (
                <div className="member-row" key={member.user_id}>
                  <PortraitAvatar name={memberName} size="lg" />
                  <div className="member-identity">
                    <strong>
                      {memberName}
                      {isSelf ? " (you)" : ""}
                    </strong>
                    <span>{member.profiles.email}</span>
                  </div>
                  {role === "owner" && member.role !== "owner" ? (
                    <select
                      aria-label={`Role for ${memberName}`}
                      value={member.role}
                      onChange={(event) =>
                        onRoleChange(
                          member.user_id,
                          event.target.value as "admin" | "member"
                        )
                      }
                    >
                      <option value="member">Member</option>
                      <option value="admin">Admin</option>
                    </select>
                  ) : (
                    <span className="owner-badge">{member.role}</span>
                  )}
                  {role === "owner" && member.role !== "owner" && (
                    <button
                      type="button"
                      className="task-row-action danger"
                      onClick={() => onRemoveMember(member.user_id)}
                    >
                      Remove
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="settings-note">
            No registered members found for this workspace.
          </p>
        )}
      </section>
      {canManage && (
        <section className="settings-section">
          <h2>
            Pending invitations{" "}
            <small className="member-count">{invites.length}</small>
          </h2>
          {invites.length ? (
            <div className="member-list">
              {invites.map((invite) => (
                <div className="member-row" key={invite.id}>
                  <div className="invite-pending-icon">
                    <Mail size={16} />
                  </div>
                  <div className="member-identity">
                    <strong>{invite.invited_email}</strong>
                    <span>
                      Sent {new Date(invite.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <span className="owner-badge">{invite.role}</span>
                  <button
                    type="button"
                    className="task-row-action danger"
                    onClick={() => onCancelInvite(invite.id)}
                  >
                    Cancel
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="settings-note">
              No invitations are waiting for a response.
            </p>
          )}
        </section>
      )}
    </>
  );
}

function ReportsPage({
  columns,
  total,
  completion,
}: {
  columns: { title: string; count: number }[];
  total: number;
  completion: number;
}) {
  return (
    <>
      <PageHeading
        title="Reports"
        subtitle="A live summary based on tasks in your board."
      />
      <div className="reports-layout">
        <section className="dashboard-panel">
          <h2 className="panel-title">Completion rate</h2>
          <strong className="report-number">{completion}%</strong>
          <p className="settings-note">
            {total} total task{total === 1 ? "" : "s"}
          </p>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${completion}%` }} />
          </div>
        </section>
        <section className="dashboard-panel">
          <h2 className="panel-title">Tasks by status</h2>
          <div className="status-summary">
            {columns.map((column) => (
              <div className="status-row" key={column.title}>
                <span>{column.title}</span>
                <b>{column.count}</b>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function SettingsPage({
  themePreference,
  onThemePreferenceChange,
  name,
  email,
}: {
  themePreference: ThemePreference;
  onThemePreferenceChange: (
    theme: ThemePreference,
    origin?: HTMLElement
  ) => void;
  name: string;
  email: string;
}) {
  return (
    <>
      <PageHeading
        title="Settings"
        subtitle="Manage your account and workspace preferences."
      />
      <section className="settings-section">
        <h2>My profile</h2>
        <div className="settings-row">
          <span>Name</span>
          <strong>{name || email.split("@")[0]}</strong>
        </div>
        <div className="settings-row">
          <span>Email</span>
          <strong>{email}</strong>
        </div>
      </section>
      <section className="settings-section">
        <h2>Appearance</h2>
        <div className="settings-row">
          <span>Color theme</span>
          <div className="theme-choice" role="group" aria-label="Color theme">
            <button
              type="button"
              aria-pressed={themePreference === "light"}
              onClick={(event) =>
                onThemePreferenceChange("light", event.currentTarget)
              }
            >
              Light
            </button>
            <button
              type="button"
              aria-pressed={themePreference === "dark"}
              onClick={(event) =>
                onThemePreferenceChange("dark", event.currentTarget)
              }
            >
              Dark
            </button>
            <button
              type="button"
              aria-pressed={themePreference === "system"}
              onClick={(event) =>
                onThemePreferenceChange("system", event.currentTarget)
              }
            >
              System
            </button>
          </div>
        </div>
      </section>
      <section className="settings-section">
        <h2>Security</h2>
        <p className="settings-note">
          Sign-in and password recovery are managed securely by Supabase Auth.
        </p>
      </section>
    </>
  );
}

function HelpPage() {
  return (
    <>
      <PageHeading
        title="Help & Support"
        subtitle="A few quick notes to help you get started."
      />
      <div className="help-grid">
        <article className="dashboard-panel">
          <h2 className="panel-title">Moving tasks</h2>
          <p className="settings-note">
            On desktop, drag the grip handle on any sticky note. On touch
            devices, press and hold the handle briefly to lift a note, or tap
            the Move to button to pick a column or lane without dragging.
          </p>
        </article>
        <article className="dashboard-panel">
          <h2 className="panel-title">Saving & backup</h2>
          <p className="settings-note">
            Your board autosaves to your Supabase account after you drop a card.
            Use Export and Import on the board to keep JSON backups anytime.
          </p>
        </article>
      </div>
    </>
  );
}

function EmptyPage({
  icon,
  title,
  text,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty-page-card">
      <div>
        <div className="empty-icon" style={{ margin: "auto" }}>
          {icon}
        </div>
        <h2>{title}</h2>
        <p>{text}</p>
        {action && <div style={{ marginTop: 16 }}>{action}</div>}
      </div>
    </div>
  );
}

function ProjectLine({
  project,
  taskCount,
}: {
  project: Project;
  taskCount: number;
}) {
  return (
    <div className="project-line">
      <span className="project-color-dot" />
      <span>{project.name}</span>
      <small>{taskCount} tasks</small>
    </div>
  );
}

function ProjectDialog({
  value,
  onChange,
  onClose,
  onSubmit,
}: {
  value: ProjectForm;
  onChange: (value: ProjectForm) => void;
  onClose: () => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  const dialogRef = useRef<HTMLFormElement>(null);
  useModalBehavior(dialogRef, onClose);
  return (
    <div
      className="project-dialog-backdrop modal-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <form
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-dialog-title"
        tabIndex={-1}
        className="project-dialog modal-panel"
        onClick={(event) => event.stopPropagation()}
        onSubmit={onSubmit}
      >
        <div className="project-dialog-heading">
          <div>
            <h2 id="project-dialog-title">
              {value.id ? "Edit project" : "New project"}
            </h2>
            <p>Keep the project basics clear and up to date.</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose}>
            <X size={17} />
          </button>
        </div>
        <label>
          Project name
          <input
            required
            data-autofocus
            value={value.name}
            onChange={(event) =>
              onChange({ ...value, name: event.target.value })
            }
          />
        </label>
        <label>
          Description
          <textarea
            rows={3}
            value={value.description}
            onChange={(event) =>
              onChange({ ...value, description: event.target.value })
            }
          />
        </label>
        <div className="project-form-grid">
          <label>
            Status
            <select
              value={value.status}
              onChange={(event) =>
                onChange({
                  ...value,
                  status: event.target.value as Project["status"],
                })
              }
            >
              <option>Planning</option>
              <option>Active</option>
              <option>Completed</option>
            </select>
          </label>
          <label>
            Start date
            <input
              type="date"
              value={value.startDate}
              onChange={(event) =>
                onChange({ ...value, startDate: event.target.value })
              }
            />
          </label>
          <label>
            Deadline
            <input
              type="date"
              value={value.deadline}
              onChange={(event) =>
                onChange({ ...value, deadline: event.target.value })
              }
            />
          </label>
        </div>
        <div className="project-dialog-actions">
          <button type="button" className="task-row-action" onClick={onClose}>
            Cancel
          </button>
          <button className="page-primary-button" type="submit">
            {value.id ? "Save project" : "Create project"}
          </button>
        </div>
      </form>
    </div>
  );
}

function ImportConfirmDialog({
  pending,
  onCancel,
  onConfirm,
}: {
  pending: PendingImport;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalBehavior(dialogRef, onCancel);
  return (
    <div
      className="project-dialog-backdrop modal-backdrop"
      onClick={onCancel}
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-confirm-title"
        tabIndex={-1}
        className="project-dialog modal-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="project-dialog-heading">
          <div>
            <h2 id="import-confirm-title">Overwrite current board?</h2>
            <p>
              Importing <strong>{pending.fileName}</strong> will replace your
              board with {pending.cardCount} card
              {pending.cardCount === 1 ? "" : "s"} across {pending.columnCount}{" "}
              column{pending.columnCount === 1 ? "" : "s"}. A backup of your
              current board will be saved locally.
            </p>
          </div>
          <button type="button" aria-label="Close" onClick={onCancel}>
            <X size={17} />
          </button>
        </div>
        <div className="project-dialog-actions">
          <button type="button" className="task-row-action" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className="page-primary-button"
            data-autofocus
            onClick={onConfirm}
          >
            Import & replace
          </button>
        </div>
      </div>
    </div>
  );
}
