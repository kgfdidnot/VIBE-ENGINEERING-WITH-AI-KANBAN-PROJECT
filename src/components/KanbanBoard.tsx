"use client";

import { useEffect, useId, useReducer, useState } from "react";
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
  INITIAL_BOARD,
  type Card,
  type ThemeMode,
} from "@/lib/kanban";
import { BoardHeader } from "./BoardHeader";
import { KanbanCard } from "./KanbanCard";
import { KanbanColumn } from "./KanbanColumn";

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

export function KanbanBoard() {
  const [board, dispatch] = useReducer(boardReducer, INITIAL_BOARD);
  const [theme, setTheme] = useState<ThemeMode>("day");
  const [activeDrag, setActiveDrag] = useState<{
    card: Card;
    columnId: string;
  } | null>(null);
  const [overColumnId, setOverColumnId] = useState<string | null>(null);
  const dndId = useId();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle("dark", theme === "night");
  }, [theme]);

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
        setActiveDrag({ card, columnId: col.id });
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
    setActiveDrag(null);
    setOverColumnId(null);
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;

    dispatch({ type: "MOVE_CARD", activeId, overId });
  }

  function handleDragCancel() {
    setActiveDrag(null);
    setOverColumnId(null);
  }

  const totalCards = board.columns.reduce(
    (sum, col) => sum + col.cards.length,
    0
  );

  return (
    <div
      data-theme={theme}
      className="orisis-backdrop flex min-h-screen flex-col"
    >
      <BoardHeader
        theme={theme}
        onThemeChange={setTheme}
        totalCards={totalCards}
      />

      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col px-5 py-6 sm:px-8">
        <DndContext
          id={dndId}
          sensors={sensors}
          collisionDetection={collisionDetection}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
          <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {board.columns.map((column) => (
              <KanbanColumn
                key={column.id}
                column={column}
                isDropTarget={
                  activeDrag !== null &&
                  overColumnId === column.id &&
                  activeDrag.columnId !== column.id
                }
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
                onDelete={() => {}}
                isOverlay
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      </main>
    </div>
  );
}
