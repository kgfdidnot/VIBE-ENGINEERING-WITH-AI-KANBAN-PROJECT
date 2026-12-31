import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "./ThemeProvider";

const { mockAuth, mockRpc, mockFrom } = vi.hoisted(() => ({
  mockAuth: {
    getSession: vi.fn(),
    onAuthStateChange: vi.fn(),
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    signInWithOtp: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    updateUser: vi.fn(),
    resend: vi.fn(),
    signOut: vi.fn(),
  },
  mockRpc: vi.fn(),
  mockFrom: vi.fn(),
}));

vi.mock("@/lib/supabase", () => ({
  getAuthRedirectUrl: (path = "/") => {
    const normalized = path.startsWith("/") ? path : `/${path}`;
    return `${window.location.origin}${normalized}`;
  },
  setRememberSession: vi.fn(),
  supabase: {
    auth: mockAuth,
    rpc: mockRpc,
    from: mockFrom,
  },
}));

vi.mock("./KanbanBoard", () => ({
  KanbanBoard: ({ workspaceId }: { workspaceId: string }) => (
    <div data-testid="kanban-board">Board:{workspaceId}</div>
  ),
}));

import { AuthGate } from "./AuthGate";

function renderAuthGate(initialMode?: "signin" | "signup" | "forgot" | "reset" | "verify") {
  return render(
    <ThemeProvider>
      <AuthGate initialMode={initialMode} />
    </ThemeProvider>
  );
}

describe("AuthGate invite and expired link flows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/");
    mockAuth.onAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    });
    mockAuth.getSession.mockResolvedValue({ data: { session: null } });
  });

  it("renders 'Send a new link' for expired invite links and resends OTP to the invite URL", async () => {
    const user = userEvent.setup();
    window.history.replaceState(
      {},
      "",
      "/?invite=inv-123#error=access_denied&error_code=otp_expired"
    );
    mockAuth.signInWithOtp.mockResolvedValue({ error: null });

    renderAuthGate();

    expect(await screen.findByRole("heading", { name: "Invitation link expired" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Email address"), "teammate@example.com");
    await user.click(screen.getByRole("button", { name: "Send a new link" }));

    await waitFor(() => {
      expect(mockAuth.signInWithOtp).toHaveBeenCalledWith({
        email: "teammate@example.com",
        options: {
          shouldCreateUser: true,
          emailRedirectTo: `${window.location.origin}/?invite=inv-123`,
        },
      });
    });
    expect(await screen.findByText(/A new link has been sent to teammate@example.com/i)).toBeInTheDocument();
  });

  it("renders 'Send a new link' for expired verification links and resends signup verification", async () => {
    const user = userEvent.setup();
    window.history.replaceState(
      {},
      "",
      "/#error=access_denied&error_code=otp_expired"
    );
    mockAuth.resend.mockResolvedValue({ error: null });

    renderAuthGate();

    expect(await screen.findByRole("heading", { name: "Verification link expired" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Email address"), "newuser@example.com");
    await user.click(screen.getByRole("button", { name: "Send a new link" }));

    await waitFor(() => {
      expect(mockAuth.resend).toHaveBeenCalledWith({
        type: "signup",
        email: "newuser@example.com",
        options: { emailRedirectTo: `${window.location.origin}/` },
      });
    });
  });

  it("completes invite flow: sets password, accepts invite RPC, and joins workspace", async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, "", "/?invite=inv-456");

    const session = {
      user: {
        id: "user-2",
        email: "invited@example.com",
        user_metadata: {},
      },
    };
    mockAuth.getSession.mockResolvedValue({ data: { session } });
    mockAuth.updateUser.mockResolvedValue({ error: null });
    mockRpc.mockResolvedValue({ data: "ws-team-1", error: null });
    mockFrom.mockReturnValue({
      select: () => ({
        eq: () =>
          Promise.resolve({
            data: [
              {
                workspace_id: "ws-team-1",
                role: "member",
                workspaces: { id: "ws-team-1", owner_id: "user-1", name: "Team Board" },
              },
            ],
            error: null,
          }),
      }),
    });

    renderAuthGate();

    expect(await screen.findByRole("heading", { name: "Join your team" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Full name"), "Alex Rivera");
    await user.type(screen.getByLabelText("New password"), "StrongPass123");
    await user.type(screen.getByLabelText("Confirm password"), "StrongPass123");
    await user.click(screen.getByRole("button", { name: "Set password & join team" }));

    await waitFor(() => {
      expect(mockAuth.updateUser).toHaveBeenCalledWith({
        password: "StrongPass123",
        data: { full_name: "Alex Rivera" },
      });
      expect(mockRpc).toHaveBeenCalledWith("accept_orisis_invite", {
        invite_id: "inv-456",
      });
    });

    expect(await screen.findByTestId("kanban-board")).toHaveTextContent("Board:ws-team-1");
  });
});
