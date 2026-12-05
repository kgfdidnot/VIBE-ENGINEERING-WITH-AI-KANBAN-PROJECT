import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { KanbanBoard } from "./KanbanBoard";

describe("KanbanBoard", () => {
  it("renders ORISIS header, layout toggle, Day/Night toggle, palette presets, and five columns", () => {
    render(<KanbanBoard />);

    expect(screen.getByRole("heading", { name: "ORISIS" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Horizontal" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(screen.getByRole("button", { name: "Vertical" })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
    expect(screen.getByRole("button", { name: "Day" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(
      screen.getByRole("button", { name: "Palette Cobalt" })
    ).toHaveAttribute("aria-pressed", "true");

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
    expect(screen.getByText("Marcus Cole")).toBeInTheDocument();
  });

  it("switches between Horizontal and Vertical layouts, Day/Night modes, and color palettes", async () => {
    const user = userEvent.setup();
    render(<KanbanBoard />);

    const verticalBtn = screen.getByRole("button", { name: "Vertical" });
    const horizontalBtn = screen.getByRole("button", { name: "Horizontal" });

    await user.click(verticalBtn);
    expect(verticalBtn).toHaveAttribute("aria-pressed", "true");
    expect(horizontalBtn).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("column-col-backlog")).toHaveAttribute(
      "data-layout",
      "vertical"
    );

    await user.click(horizontalBtn);
    expect(horizontalBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("column-col-backlog")).toHaveAttribute(
      "data-layout",
      "horizontal"
    );

    const nightBtn = screen.getByRole("button", { name: "Night" });
    await user.click(nightBtn);
    expect(nightBtn).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.dataset.theme).toBe("night");

    await user.click(screen.getByRole("button", { name: "Palette Emerald" }));
    expect(document.documentElement.dataset.palette).toBe("emerald");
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

  it("adds a card via portrait picker, edits it via modal, and deletes it", async () => {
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
    await user.click(
      screen.getByRole("button", { name: "Select portrait Samir Patel" })
    );

    await user.click(screen.getByRole("button", { name: "Add card" }));

    const reviewColumn = screen.getByTestId("column-col-review");
    expect(
      within(reviewColumn).getByText("Verify release checklist")
    ).toBeInTheDocument();
    expect(within(reviewColumn).getByText("Samir Patel")).toBeInTheDocument();

    await user.click(
      within(reviewColumn).getByRole("button", {
        name: "Edit card Verify release checklist",
      })
    );
    const modal = screen.getByRole("dialog", { name: "Task Details" });
    const modalTitle = within(modal).getByLabelText("Title");
    await user.clear(modalTitle);
    await user.type(modalTitle, "Release checklist approved");
    await user.click(within(modal).getByRole("button", { name: "Save changes" }));

    expect(
      within(reviewColumn).getByText("Release checklist approved")
    ).toBeInTheDocument();

    await user.click(
      within(reviewColumn).getByRole("button", {
        name: "Delete card Release checklist approved",
      })
    );
    expect(
      within(reviewColumn).queryByText("Release checklist approved")
    ).not.toBeInTheDocument();
  });

  it("creates a task via the header New task modal with portrait selection", async () => {
    const user = userEvent.setup();
    render(<KanbanBoard />);

    await user.click(screen.getByRole("button", { name: "New task" }));
    const modal = screen.getByRole("dialog", { name: "New Task" });

    await user.type(within(modal).getByLabelText("Title"), "Launch sprint review");
    await user.type(
      within(modal).getByLabelText("Details"),
      "Prepare demo deck and metrics."
    );
    await user.click(within(modal).getByRole("button", { name: "Marcus Cole" }));
    await user.selectOptions(within(modal).getByLabelText("Column"), "col-done");
    await user.click(within(modal).getByRole("button", { name: "Create task" }));

    const doneCol = screen.getByTestId("column-col-done");
    expect(within(doneCol).getByText("Launch sprint review")).toBeInTheDocument();
  });
});
