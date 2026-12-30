import { describe, expect, it } from "vitest";
import {
  BOARD_SCHEMA_VERSION,
  boardPayloadKey,
  boardReducer,
  getAssigneeAccent,
  getInitials,
  getTeamMembers,
  INITIAL_BOARD,
  isCardOverdue,
  migrateBoard,
  resolveSaveResult,
  TEAM_ROSTER,
} from "./kanban";
import { buildBoardExportJson, parseBoardImportJson } from "./boardIO";

describe("board persistence", () => {
  it("treats only the latest save as authoritative and skips identical payloads", () => {
    const key = boardPayloadKey(INITIAL_BOARD, [], []);
    expect(boardPayloadKey(INITIAL_BOARD, [], [])).toBe(key);
    expect(boardPayloadKey(INITIAL_BOARD, [{ id: "p1" }], [])).not.toBe(key);
    expect(resolveSaveResult(1, 2, true)).toBe("ignore");
    expect(resolveSaveResult(2, 2, true)).toBe("commit");
    expect(resolveSaveResult(2, 2, false)).toBe("rollback");
  });
});

describe("boardReducer", () => {
  it("initializes with five columns and ten unassigned sample cards", () => {
    expect(INITIAL_BOARD.columns).toHaveLength(5);
    expect(TEAM_ROSTER).toHaveLength(0);
    const totalCards = INITIAL_BOARD.columns.reduce(
      (sum, col) => sum + col.cards.length,
      0
    );
    expect(totalCards).toBe(10);
    for (const col of INITIAL_BOARD.columns) {
      for (const card of col.cards) {
        expect(card.title.length).toBeGreaterThan(0);
        expect(card.details.length).toBeGreaterThan(0);
        expect(card.assignee.length).toBeGreaterThan(0);
      }
    }
  });

  it("renames a column and ignores blank titles", () => {
    const renamed = boardReducer(INITIAL_BOARD, {
      type: "RENAME_COLUMN",
      columnId: "col-backlog",
      title: "  Discovery  ",
    });
    expect(renamed.columns[0].title).toBe("Discovery");

    const unchanged = boardReducer(renamed, {
      type: "RENAME_COLUMN",
      columnId: "col-backlog",
      title: "   ",
    });
    expect(unchanged.columns[0].title).toBe("Discovery");
  });

  it("adds a card with title, details, and assignee to the target column", () => {
    const next = boardReducer(INITIAL_BOARD, {
      type: "ADD_CARD",
      columnId: "col-todo",
      id: "card-custom",
      title: "Ship telemetry check",
      details: "Verify event payloads on staging.",
      assignee: "Ariana Chen",
    });

    const todoCol = next.columns.find((c) => c.id === "col-todo");
    expect(todoCol?.cards.at(-1)).toEqual({
      id: "card-custom",
      title: "Ship telemetry check",
      details: "Verify event payloads on staging.",
      assignee: "Ariana Chen",
    });
  });

  it("ignores adding a card with an empty title and defaults blank assignee", () => {
    const ignored = boardReducer(INITIAL_BOARD, {
      type: "ADD_CARD",
      columnId: "col-todo",
      title: "   ",
      details: "No title",
      assignee: "Ari Chen",
    });
    expect(ignored).toBe(INITIAL_BOARD);

    const defaulted = boardReducer(INITIAL_BOARD, {
      type: "ADD_CARD",
      columnId: "col-todo",
      id: "card-unassigned",
      title: "Cleanup styles",
      details: "",
      assignee: "   ",
    });
    const todoCol = defaulted.columns.find((c) => c.id === "col-todo");
    expect(todoCol?.cards.at(-1)?.assignee).toBe("Unassigned");
  });

  it("updates card details and moves a card to another column when targetColumnId changes", () => {
    const updatedInPlace = boardReducer(INITIAL_BOARD, {
      type: "UPDATE_CARD",
      columnId: "col-backlog",
      cardId: "card-1",
      title: "Define Q1 onboarding metrics",
      details: "Updated activation milestones.",
      assignee: "Elena Vance",
    });
    expect(updatedInPlace.columns[0].cards[0]).toEqual({
      id: "card-1",
      title: "Define Q1 onboarding metrics",
      details: "Updated activation milestones.",
      assignee: "Elena Vance",
    });

    const movedAndUpdated = boardReducer(updatedInPlace, {
      type: "UPDATE_CARD",
      columnId: "col-backlog",
      cardId: "card-1",
      targetColumnId: "col-done",
      title: "Define Q1 onboarding metrics",
      details: "Signed off by product.",
      assignee: "Elena Vance",
    });
    expect(movedAndUpdated.columns[0].cards.map((c) => c.id)).toEqual([
      "card-2",
    ]);
    expect(movedAndUpdated.columns[4].cards.at(-1)).toEqual({
      id: "card-1",
      title: "Define Q1 onboarding metrics",
      details: "Signed off by product.",
      assignee: "Elena Vance",
    });
  });

  it("deletes a card from a column", () => {
    const next = boardReducer(INITIAL_BOARD, {
      type: "DELETE_CARD",
      columnId: "col-backlog",
      cardId: "card-1",
    });
    const backlog = next.columns.find((c) => c.id === "col-backlog");
    expect(backlog?.cards.map((c) => c.id)).toEqual(["card-2"]);
  });

  it("moves a card within the same column", () => {
    const next = boardReducer(INITIAL_BOARD, {
      type: "MOVE_CARD",
      activeId: "card-1",
      overId: "card-2",
    });
    expect(next.columns[0].cards.map((c) => c.id)).toEqual(["card-2", "card-1"]);
  });

  it("moves a card across columns onto another card or empty column", () => {
    const movedOverCard = boardReducer(INITIAL_BOARD, {
      type: "MOVE_CARD",
      activeId: "card-1",
      overId: "card-3",
    });
    expect(movedOverCard.columns[0].cards.map((c) => c.id)).toEqual(["card-2"]);
    expect(movedOverCard.columns[1].cards.map((c) => c.id)).toEqual([
      "card-1",
      "card-3",
      "card-4",
    ]);

    const remove7 = boardReducer(INITIAL_BOARD, {
      type: "DELETE_CARD",
      columnId: "col-review",
      cardId: "card-7",
    });
    const emptied = boardReducer(remove7, {
      type: "DELETE_CARD",
      columnId: "col-review",
      cardId: "card-8",
    });
    const movedToEmptyCol = boardReducer(emptied, {
      type: "MOVE_CARD",
      activeId: "card-1",
      overId: "col-review",
    });
    expect(movedToEmptyCol.columns[3].cards.map((c) => c.id)).toEqual(["card-1"]);
  });
});

describe("assignee and team helpers", () => {
  it("builds crisp initials from names", () => {
    expect(getInitials("Ari Chen")).toBe("AC");
    expect(getInitials("Prince")).toBe("PR");
    expect(getInitials("  ")).toBe("?");
  });

  it("maps assignees deterministically to the three accent slots", () => {
    const accent = getAssigneeAccent("Ari Chen");
    expect(["primary", "secondary", "tertiary"]).toContain(accent);
    expect(getAssigneeAccent("Ari Chen")).toBe(accent);
  });

  it("aggregates only actual assignees from cards", () => {
    const team = getTeamMembers(INITIAL_BOARD.columns);
    expect(team).toEqual([{ name: "Unassigned", count: 10, accent: getAssigneeAccent("Unassigned") }]);
  });
});

describe("migration, undo, duplicate, move, and JSON IO", () => {
  it("duplicates, deletes, and restores a card at its original position", () => {
    const duplicated = boardReducer(INITIAL_BOARD, {
      type: "DUPLICATE_CARD",
      columnId: "col-backlog",
      cardId: "card-1",
      newId: "card-1-copy",
    });
    expect(duplicated.columns[0].cards.map((c) => c.id)).toEqual([
      "card-1",
      "card-1-copy",
      "card-2",
    ]);
    expect(duplicated.columns[0].cards[1].title).toBe(
      "Define Q4 onboarding metrics (copy)"
    );

    const origCard = INITIAL_BOARD.columns[0].cards[0];
    const deleted = boardReducer(INITIAL_BOARD, {
      type: "DELETE_CARD",
      columnId: "col-backlog",
      cardId: "card-1",
    });
    const restored = boardReducer(deleted, {
      type: "RESTORE_CARD",
      columnId: "col-backlog",
      card: origCard,
      index: 0,
    });
    expect(restored.columns[0].cards.map((c) => c.id)).toEqual([
      "card-1",
      "card-2",
    ]);
  });

  it("moves a card across columns and lanes with MOVE_CARD_TO", () => {
    const moved = boardReducer(INITIAL_BOARD, {
      type: "MOVE_CARD_TO",
      columnId: "col-backlog",
      cardId: "card-1",
      targetColumnId: "col-done",
      targetLane: "design",
    });
    expect(moved.columns[0].cards.map((c) => c.id)).toEqual(["card-2"]);
    const arrived = moved.columns[4].cards.find((c) => c.id === "card-1");
    expect(arrived?.lane).toBe("design");
  });

  it("migrates legacy boards idempotently and handles corrupt inputs safely", () => {
    const legacy = {
      columns: [
        {
          id: "col-backlog",
          title: "Backlog",
          accent: "primary",
          cards: [
            { id: "c1", title: "Task", details: "", assignee: "Maya Lin" },
          ],
        },
      ],
    };
    const first = migrateBoard(legacy, new Set(["Maya Lin"]));
    expect(first.migrated).toBe(true);
    expect(first.backup).toBeTruthy();
    expect(first.board.schemaVersion).toBe(BOARD_SCHEMA_VERSION);
    expect(first.board.columns[0].cards[0].assignee).toBe("Unassigned");

    const second = migrateBoard(first.board);
    expect(second.migrated).toBe(false);
    expect(second.backup).toBeUndefined();

    expect(migrateBoard("corrupt").board).toBe(INITIAL_BOARD);
    expect(migrateBoard({ columns: [] }).board).toBe(INITIAL_BOARD);
  });

  it("detects overdue dates accurately", () => {
    expect(
      isCardOverdue(
        { id: "a", title: "Old", details: "", assignee: "Unassigned", dueDate: "2026-01-01" },
        "2026-12-30"
      )
    ).toBe(true);
    expect(
      isCardOverdue(
        { id: "b", title: "Future", details: "", assignee: "Unassigned", dueDate: "2027-01-01" },
        "2026-12-30"
      )
    ).toBe(false);
    expect(
      isCardOverdue({ id: "c", title: "None", details: "", assignee: "Unassigned" }, "2026-12-30")
    ).toBe(false);
  });

  it("exports and validates imported JSON safely", () => {
    const json = buildBoardExportJson(INITIAL_BOARD, []);
    const ok = parseBoardImportJson(json);
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.columnCount).toBe(5);
      expect(ok.cardCount).toBe(10);
    }

    const badJson = parseBoardImportJson("{not json");
    expect(badJson.ok).toBe(false);

    const missingCols = parseBoardImportJson(JSON.stringify({ hello: "world" }));
    expect(missingCols.ok).toBe(false);
  });
});
