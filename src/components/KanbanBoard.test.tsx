import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { KanbanBoard } from "./KanbanBoard";

describe("KanbanBoard", () => {
  it("renders ORISIS header, Day/Night toggle, five columns, and initial dummy cards", () => {
    render(<KanbanBoard />);

    expect(screen.getByRole("heading", { name: "ORISIS" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Day" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(screen.getByRole("button", { name: "Night" })).toHaveAttribute(
      "aria-pressed",
      "false"
    );

    const columnTitles = [
      "Backlog",
      "To Do",
      "In Progress",
      "In Review",
      "Done",
    ];
    for (const title of columnTitles) {
      expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    }

    expect(
      screen.getByText("Define Q4 onboarding metrics")
    ).toBeInTheDocument();
    expect(screen.getAllByText("Maya Lin").length).toBeGreaterThan(0);
  });

  it("toggles between Day and Night modes", async () => {
    const user = userEvent.setup();
    render(<KanbanBoard />);

    const nightBtn = screen.getByRole("button", { name: "Night" });
    const dayBtn = screen.getByRole("button", { name: "Day" });

    await user.click(nightBtn);
    expect(nightBtn).toHaveAttribute("aria-pressed", "true");
    expect(dayBtn).toHaveAttribute("aria-pressed", "false");
    expect(document.documentElement.dataset.theme).toBe("night");

    await user.click(dayBtn);
    expect(dayBtn).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.dataset.theme).toBe("day");
  });

  it("renames a column inline and supports Escape to cancel", async () => {
    const user = userEvent.setup();
    render(<KanbanBoard />);

    await user.click(
      screen.getByRole("button", { name: "Rename column Backlog" })
    );
    const input = screen.getByRole("textbox", { name: "Column title" });
    await user.clear(input);
    await user.type(input, "Intake{Enter}");

    expect(screen.getByRole("heading", { name: "Intake" })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Backlog" })
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Rename column Intake" })
    );
    const inputAgain = screen.getByRole("textbox", { name: "Column title" });
    await user.clear(inputAgain);
    await user.type(inputAgain, "Discarded{Escape}");

    expect(screen.getByRole("heading", { name: "Intake" })).toBeInTheDocument();
  });

  it("adds a new card with title, details, and responsible person, then deletes it", async () => {
    const user = userEvent.setup();
    render(<KanbanBoard />);

    await user.click(
      screen.getByRole("button", { name: "Add card to In Review" })
    );

    await user.type(
      screen.getByRole("textbox", { name: "Card title" }),
      "Verify release checklist"
    );
    await user.type(
      screen.getByRole("textbox", { name: "Card details" }),
      "Check analytics and error monitoring before launch."
    );
    await user.type(
      screen.getByRole("textbox", { name: "Responsible person" }),
      "Samir Patel"
    );

    await user.click(screen.getByRole("button", { name: "Add card" }));

    const reviewColumn = screen.getByTestId("column-col-review");
    expect(
      within(reviewColumn).getByText("Verify release checklist")
    ).toBeInTheDocument();
    expect(
      within(reviewColumn).getByText(
        "Check analytics and error monitoring before launch."
      )
    ).toBeInTheDocument();
    expect(within(reviewColumn).getByText("Samir Patel")).toBeInTheDocument();

    await user.click(
      within(reviewColumn).getByRole("button", {
        name: "Delete card Verify release checklist",
      })
    );
    expect(
      within(reviewColumn).queryByText("Verify release checklist")
    ).not.toBeInTheDocument();
  });
});
