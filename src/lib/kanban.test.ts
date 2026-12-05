import { describe, expect, it } from "vitest";
import {
  boardReducer,
  getAssigneeAccent,
  getInitials,
  INITIAL_BOARD,
} from "./kanban";

describe("boardReducer", () => {
  it("initializes with exactly five fixed columns and dummy cards", () => {
    expect(INITIAL_BOARD.columns).toHaveLength(5);
    const totalCards = INITIAL_BOARD.columns.reduce(
      (sum, col) => sum + col.cards.length,
      0
    );
    expect(totalCards).toBeGreaterThanOrEqual(5);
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
      assignee: "Maya Lin",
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

    const emptied = boardReducer(INITIAL_BOARD, {
      type: "DELETE_CARD",
      columnId: "col-review",
      cardId: "card-7",
    });
    const movedToEmptyCol = boardReducer(emptied, {
      type: "MOVE_CARD",
      activeId: "card-1",
      overId: "col-review",
    });
    expect(movedToEmptyCol.columns[3].cards.map((c) => c.id)).toEqual(["card-1"]);
  });
});

describe("assignee formatting helpers", () => {
  it("builds crisp initials from names", () => {
    expect(getInitials("Maya Lin")).toBe("ML");
    expect(getInitials("Prince")).toBe("PR");
    expect(getInitials("  ")).toBe("?");
  });

  it("maps assignees deterministically to the three accent colors", () => {
    const accent = getAssigneeAccent("Maya Lin");
    expect(["indigo", "coral", "teal"]).toContain(accent);
    expect(getAssigneeAccent("Maya Lin")).toBe(accent);
  });
});
