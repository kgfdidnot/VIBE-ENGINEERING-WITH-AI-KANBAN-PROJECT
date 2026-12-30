"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Activity, Bell, CalendarDays, ChevronDown, ChevronsLeft, CircleHelp,
  ClipboardCheck, FolderKanban, LayoutDashboard, ListTodo, Menu,
  Plus, Search, Settings2, UsersRound, ChartNoAxesColumnIncreasing,
} from "lucide-react";
import type { ResolvedTheme } from "@/lib/theme";
import { BrandMark } from "./BrandMark";
import { PortraitAvatar } from "./PortraitAvatar";
import { ThemePicker } from "./ThemePicker";
import { ThemeToggle } from "./ThemeToggle";

export type WorkspacePage = "Overview" | "My Tasks" | "Kanban Board" | "Projects" | "Calendar" | "Team" | "Activity" | "Reports" | "Settings" | "Help & Support";
export type ThemeMode = ResolvedTheme;
export interface WorkspaceOption { id: string; ownerId: string; name: string; role: string }

const NAV_GROUPS = [
  { label: "WORKSPACE", items: [
    { name: "Overview" as const, icon: LayoutDashboard },
    { name: "My Tasks" as const, icon: ListTodo },
    { name: "Kanban Board" as const, icon: ClipboardCheck },
    { name: "Projects" as const, icon: FolderKanban },
    { name: "Calendar" as const, icon: CalendarDays },
  ] },
  { label: "MANAGEMENT", items: [
    { name: "Team" as const, icon: UsersRound },
    { name: "Activity" as const, icon: Activity },
    { name: "Reports" as const, icon: ChartNoAxesColumnIncreasing },
  ] },
  { label: "PREFERENCES", items: [
    { name: "Settings" as const, icon: Settings2 },
    { name: "Help & Support" as const, icon: CircleHelp },
  ] },
];

interface WorkspaceChromeProps {
  activePage: WorkspacePage;
  onNavigate: (page: WorkspacePage) => void;
  userName: string;
  userEmail: string;
  workspaces: WorkspaceOption[];
  activeWorkspaceId: string;
  onWorkspaceChange: (workspaceId: string) => void;
  onSignOut: () => void;
  theme: ThemeMode;
  onToggleTheme: (originElement: HTMLElement) => void;
  searchValue: string;
  onSearchChange: (value: string) => void;
  onCreateTask: () => void;
  children: ReactNode;
}

export function WorkspaceChrome({ activePage, onNavigate, userName, userEmail, workspaces, activeWorkspaceId, onWorkspaceChange, onSignOut, theme, onToggleTheme, searchValue, onSearchChange, onCreateTask, children }: WorkspaceChromeProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menu, setMenu] = useState<"workspace" | "profile" | "notifications" | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const workspaceTriggerRef = useRef<HTMLButtonElement>(null);
  const profileTriggerRef = useRef<HTMLButtonElement>(null);
  const notificationsTriggerRef = useRef<HTMLButtonElement>(null);
  const workspaceMenuRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const notificationsMenuRef = useRef<HTMLDivElement>(null);

  const displayName = userName.trim() || userEmail.split("@")[0] || "Account";
  const initialsName = userName.trim() || userEmail;

  function navigate(page: WorkspacePage) {
    onNavigate(page);
    setMobileOpen(false);
  }

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if (event.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes((event.target as HTMLElement).tagName)) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  useEffect(() => {
    if (!menu) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node;
      const refs = [
        workspaceTriggerRef.current,
        profileTriggerRef.current,
        notificationsTriggerRef.current,
        workspaceMenuRef.current,
        profileMenuRef.current,
        notificationsMenuRef.current,
      ];
      if (refs.some((el) => el?.contains(target))) return;
      setMenu(null);
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      const trigger =
        menu === "workspace"
          ? workspaceTriggerRef.current
          : menu === "profile"
            ? profileTriggerRef.current
            : notificationsTriggerRef.current;
      setMenu(null);
      trigger?.focus();
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [menu]);

  const activeWorkspace = workspaces.find((workspace) => workspace.id === activeWorkspaceId);
  return (
    <div className={`workspace-app${collapsed ? " sidebar-collapsed" : ""}`} data-theme={theme}>
      {mobileOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside className={`workspace-sidebar${mobileOpen ? " mobile-open" : ""}`}>
        <div className="sidebar-brand"><BrandMark size={34} />{!collapsed && <div className="sidebar-brand-copy"><b>ORISIS</b><span>KANBAN</span></div>}<button className="sidebar-collapse" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCollapsed(!collapsed)}>{collapsed ? <Menu size={21} strokeWidth={2.1} /> : <ChevronsLeft size={19} />}</button></div>
        <button
          ref={workspaceTriggerRef}
          type="button"
          className="workspace-switcher"
          aria-haspopup="menu"
          aria-expanded={menu === "workspace"}
          onClick={() => setMenu(menu === "workspace" ? null : "workspace")}
        >
          <span className="workspace-switcher-icon">O</span>
          {!collapsed && <><span className="workspace-switcher-copy"><b>{activeWorkspace?.name ?? "Workspace"}</b><small>{activeWorkspace?.role === "owner" ? "Owner" : "Member"}</small></span><ChevronDown size={15} /></>}
        </button>
        {menu === "workspace" && (
          <div ref={workspaceMenuRef} role="menu" aria-label="Workspaces" className="sidebar-popover popover-menu popover-top-left">
            <strong>Switch workspace</strong>
            {workspaces.map((workspace) => (
              <button
                type="button"
                role="menuitem"
                className="workspace-option"
                key={workspace.id}
                aria-current={workspace.id === activeWorkspaceId ? "true" : undefined}
                onClick={() => { onWorkspaceChange(workspace.id); setMenu(null); }}
              >
                {workspace.name}<small>{workspace.role}</small>
              </button>
            ))}
          </div>
        )}
        <nav className="sidebar-nav" aria-label="Workspace navigation">
          {NAV_GROUPS.map((group) => <div className="nav-group" key={group.label}><p className="nav-group-label">{!collapsed && group.label}</p>{group.items.map(({ name, icon: Icon }) => <button key={name} aria-label={name} className={`nav-item${activePage === name ? " active" : ""}`} onClick={() => navigate(name)} title={collapsed ? name : undefined} aria-current={activePage === name ? "page" : undefined}><Icon size={17} strokeWidth={1.8} /><span>{!collapsed && name}</span></button>)}</div>)}
        </nav>
        {!collapsed && <div className="sidebar-theme-picker"><ThemePicker /></div>}
        <button
          ref={profileTriggerRef}
          type="button"
          className="sidebar-account"
          aria-haspopup="menu"
          aria-expanded={menu === "profile"}
          onClick={() => setMenu(menu === "profile" ? null : "profile")}
        >
          <PortraitAvatar name={initialsName} size="lg" />
          <span className="account-copy"><b>{displayName}</b><small>{userEmail}</small></span>
          <ChevronDown className="account-caret" size={15} />
        </button>
        {menu === "profile" && (
          <div ref={profileMenuRef} role="menu" aria-label="Account menu" className="profile-popover popover-menu popover-bottom-left">
            <strong>{displayName}</strong>
            <span>{userEmail}</span>
            <button type="button" role="menuitem" onClick={onSignOut}>Sign out</button>
          </div>
        )}
      </aside>

      <div className="workspace-main">
        <header className="workspace-topbar">
          <div className="topbar-leading"><button className="mobile-menu-button" aria-label="Open navigation" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}><Menu size={25} strokeWidth={2} /></button><div className="breadcrumbs"><span>Workspace</span><b>/</b><strong>{activePage}</strong></div></div>
          <div className="topbar-actions">
            <label className="global-search"><Search size={16} /><input ref={searchRef} aria-label="Search tasks" placeholder="Search tasks..." value={searchValue} onChange={(e) => onSearchChange(e.target.value)} /><kbd>/</kbd></label>
            <button
              ref={notificationsTriggerRef}
              type="button"
              className="icon-action"
              aria-label="Notifications"
              aria-haspopup="dialog"
              aria-expanded={menu === "notifications"}
              onClick={() => setMenu(menu === "notifications" ? null : "notifications")}
            >
              <Bell size={17} />
            </button>
            <ThemeToggle theme={theme} onToggle={onToggleTheme} className="icon-action" />
            <button type="button" className="create-task-button" aria-label="New task" onClick={onCreateTask}><Plus size={16} aria-hidden="true" /><span>New task</span></button>
          </div>
          {menu === "notifications" && (
            <div ref={notificationsMenuRef} role="dialog" aria-label="Notifications" className="notification-popover popover-menu popover-top-right">
              <b>You’re all caught up</b>
              <span>New activity will appear here.</span>
            </div>
          )}
        </header>
        <main className="workspace-content">{children}</main>
      </div>
    </div>
  );
}
