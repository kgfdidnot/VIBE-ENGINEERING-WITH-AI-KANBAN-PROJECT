"use client";

import { useEffect, useId, useMemo, useReducer, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import {
  boardReducer,
  getTeamMembers,
  INITIAL_BOARD,
  TEAM_ROSTER,
  type AccentColor,
  type BoardLayout,
  type Card,
  type ThemeMode,
  type ThemePalette,
} from "@/lib/kanban";
import { BoardHeader } from "./BoardHeader";
import { CardModal } from "./CardModal";
import { KanbanCard } from "./KanbanCard";
import { KanbanColumn } from "./KanbanColumn";
import { supabase } from "@/lib/supabase";

interface KanbanBoardProps { userId?: string; onSignOut?: () => void }

const collisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) {
    const cardCollision = pointerCollisions.find((entry) => {
      const container = args.droppableContainers.find((c) => c.id === entry.id);
      return container?.data.current?.type === "card";
    });
    return cardCollision ? [cardCollision] : [pointerCollisions[0]];
  }
  return closestCorners(args);
};

type ModalState =
  | { mode: "create"; columnId: string }
  | { mode: "edit"; columnId: string; card: Card }
  | null;

export function KanbanBoard({ userId, onSignOut }: KanbanBoardProps) {
  const [board, dispatch] = useReducer(boardReducer, INITIAL_BOARD);
  const [boardReady, setBoardReady] = useState(!userId);
  const [saveError, setSaveError] = useState("");
  const [theme, setTheme] = useState<ThemeMode>("day");
  const [palette, setPalette] = useState<ThemePalette>("cobalt");
  const [layout, setLayout] = useState<BoardLayout>("horizontal");
  const [highlightedMember, setHighlightedMember] = useState<string | null>(
    null
  );
  const [modal, setModal] = useState<ModalState>(null);
  const [activeDrag, setActiveDrag] = useState<{
    card: Card;
    columnId: string;
    columnAccent: AccentColor;
  } | null>(null);
  const [overColumnId, setOverColumnId] = useState<string | null>(null);
  const lastDragEndRef = useRef<number>(0);
  const dndId = useId();

  useEffect(() => {
    const client = supabase;
    if (!userId || !client) return;
    let active = true;
    void (async () => {
      const { data, error } = await client.from("user_boards").select("board").eq("owner_id", userId).maybeSingle();
      if (!active) return;
      if (error) setSaveError(`Could not load board: ${error.message}`);
      else if (data?.board) dispatch({ type: "REPLACE_BOARD", board: data.board as typeof INITIAL_BOARD });
      setBoardReady(true);
    })();
    return () => { active = false; };
  }, [userId]);

  useEffect(() => {
    const client = supabase;
    if (!userId || !client || !boardReady) return;
    const timer = window.setTimeout(() => {
      void client.from("user_boards").upsert({ owner_id: userId, board, updated_at: new Date().toISOString() }).then(({ error }) => {
        setSaveError(error ? `Could not save board: ${error.message}` : "");
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [board, boardReady, userId]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.palette = palette;
    document.documentElement.classList.toggle("dark", theme === "night");
  }, [theme, palette]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  function findColumnIdForTarget(targetId: string): string | null {
    for (const col of board.columns) {
      if (col.id === targetId) return col.id;
      if (col.cards.some((card) => card.id === targetId)) return col.id;
    }
    return null;
  }

  function handleDragStart(event: DragStartEvent) {
    const activeId = String(event.active.id);
    for (const col of board.columns) {
      const card = col.cards.find((item) => item.id === activeId);
      if (card) {
        setActiveDrag({ card, columnId: col.id, columnAccent: col.accent });
        setOverColumnId(col.id);
        return;
      }
    }
  }

  function handleDragOver(event: DragOverEvent) {
    const nextOverColumn = event.over
      ? findColumnIdForTarget(String(event.over.id))
      : null;
    if (nextOverColumn !== overColumnId) {
      setOverColumnId(nextOverColumn);
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    lastDragEndRef.current = Date.now();
    setActiveDrag(null);
    setOverColumnId(null);
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;

    dispatch({ type: "MOVE_CARD", activeId, overId });
  }

  function handleDragCancel() {
    lastDragEndRef.current = Date.now();
    setActiveDrag(null);
    setOverColumnId(null);
  }

  const totalCards = board.columns.reduce(
    (sum, col) => sum + col.cards.length,
    0
  );
  const doneCards = board.columns[board.columns.length - 1]?.cards.length ?? 0;
  const teamMembers = useMemo(
    () => getTeamMembers(board.columns),
    [board.columns]
  );
  const selectableNames = useMemo(() => {
    const merged = new Set(TEAM_ROSTER);
    for (const member of teamMembers) {
      if (member.name !== "Unassigned") merged.add(member.name);
    }
    return Array.from(merged);
  }, [teamMembers]);

  if (!boardReady) return <div className="p-10 text-center">Loading your board…</div>;

  function handleOpenEditModal(columnId: string, card: Card) {
    if (Date.now() - lastDragEndRef.current < 150) return;
    setModal({ mode: "edit", columnId, card });
  }

  return (
    <div
      data-theme={theme}
      data-palette={palette}
      data-layout={layout}
      className="orisis-backdrop flex min-h-screen flex-col"
    >
      <BoardHeader
        onSignOut={onSignOut}
        theme={theme}
        palette={palette}
        layout={layout}
        onThemeChange={setTheme}
        onPaletteChange={setPalette}
        onLayoutChange={setLayout}
        totalCards={totalCards}
        doneCards={doneCards}
        teamMembers={teamMembers}
        highlightedMember={highlightedMember}
        onToggleMember={(name) =>
          setHighlightedMember((prev) => (prev === name ? null : name))
        }
        onNewTask={() =>
          setModal({
            mode: "create",
            columnId: board.columns[0]?.id ?? "col-backlog",
          })
        }
      />

      <main className="mx-auto flex w-full max-w-[1640px] flex-1 flex-col px-5 py-6 sm:px-8">
        {saveError && <p role="status" className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{saveError}</p>}
        <DndContext
          id={dndId}
          sensors={sensors}
          collisionDetection={collisionDetection}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
          <div
            data-testid="board-columns"
            className={
              layout === "vertical"
                ? "mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4"
                : "grid flex-1 grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
            }
          >
            {board.columns.map((column) => (
              <KanbanColumn
                key={column.id}
                column={column}
                layout={layout}
                isDropTarget={
                  activeDrag !== null &&
                  overColumnId === column.id &&
                  activeDrag.columnId !== column.id
                }
                highlightedMember={highlightedMember}
                onRenameColumn={(columnId, title) =>
                  dispatch({ type: "RENAME_COLUMN", columnId, title })
                }
                onAddCard={(columnId, title, details, assignee) =>
                  dispatch({
                    type: "ADD_CARD",
                    columnId,
                    title,
                    details,
                    assignee,
                  })
                }
                onEditCard={handleOpenEditModal}
                onDeleteCard={(columnId, cardId) =>
                  dispatch({ type: "DELETE_CARD", columnId, cardId })
                }
              />
            ))}
          </div>

          <DragOverlay>
            {activeDrag ? (
              <KanbanCard
                card={activeDrag.card}
                columnId={activeDrag.columnId}
                columnAccent={activeDrag.columnAccent}
                onEdit={() => {}}
                onDelete={() => {}}
                isOverlay
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      </main>

      {modal && (
        <CardModal
          mode={modal.mode}
          columns={board.columns}
          initialColumnId={modal.columnId}
          card={modal.mode === "edit" ? modal.card : undefined}
          teamNames={selectableNames}
          onClose={() => setModal(null)}
          onSave={({ title, details, assignee, targetColumnId }) => {
            if (modal.mode === "create") {
              dispatch({
                type: "ADD_CARD",
                columnId: targetColumnId,
                title,
                details,
                assignee,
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
              });
            }
            setModal(null);
          }}
          onDelete={
            modal.mode === "edit"
              ? () => {
                  dispatch({
                    type: "DELETE_CARD",
                    columnId: modal.columnId,
                    cardId: modal.card.id,
                  });
                  setModal(null);
                }
              : undefined
          }
        />
      )}
    </div>
  );
}
