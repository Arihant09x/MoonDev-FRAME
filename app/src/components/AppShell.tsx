import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Activity, ArrowUpRight, FolderKanban, GalleryVerticalEnd, LayoutDashboard, Menu, Plus, Settings2, Sparkles, X } from "lucide-react";
import { motion } from "framer-motion";
import { Logo } from "./Logo";
import { Button } from "./UI";
import { health } from "../lib/api";
import { listProjects } from "../lib/db";
import { useUi } from "../store/ui";

const navigation = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/new", label: "New release", icon: Plus },
  { to: "/projects", label: "Projects", icon: FolderKanban },
  { to: "/brand-kit", label: "Brand kit", icon: GalleryVerticalEnd },
  { to: "/settings", label: "Settings", icon: Settings2 }
];
const titles: Record<string, string> = { "/": "Overview", "/new": "New release", "/projects": "Projects", "/brand-kit": "Brand kit", "/settings": "Settings" };
export function AppShell() {
  const { sidebarOpen, setSidebarOpen } = useUi(); const [menuOpen, setMenuOpen] = useState(false); const location = useLocation(); const navigate = useNavigate();
  const healthQuery = useQuery({ queryKey: ["health"], queryFn: health, retry: false, refetchInterval: 60_000 });
  const projectsQuery = useQuery({ queryKey: ["projects"], queryFn: listProjects });
  const apiReady = healthQuery.data?.providers.gemini || healthQuery.data?.providers.groq;
  return <div className="app-shell">
    <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
      <div className="sidebar-head"><Logo /> <button className="mobile-close icon-button" aria-label="Close navigation" onClick={() => setSidebarOpen(false)}><X size={18}/></button></div>
      <div className="workspace-select"><div className="workspace-avatar">M</div><div className="workspace-copy"><strong>Moonlight Studio</strong><span>Creative workspace</span></div><span className="workspace-caret">⌄</span></div>
      <div className="nav-caption">WORKSPACE</div>
      <nav className="main-nav" aria-label="Main navigation">{navigation.map(({ to, label, icon: Icon }) => <NavLink onClick={() => setSidebarOpen(false)} key={to} to={to} end={to === "/"} className={({ isActive }) => `nav-link ${isActive ? "nav-active" : ""}`}><Icon size={17} strokeWidth={1.8}/><span>{label}</span>{label === "Projects" && (projectsQuery.data?.length || 0) > 0 && <small>{projectsQuery.data?.length}</small>}</NavLink>)}</nav>
      <div className="sidebar-spacer" />
      <div className="sidebar-projects"><div className="sidebar-projects-title"><span>RECENT PROJECTS</span><button aria-label="View all projects" onClick={() => navigate("/projects")}><ArrowUpRight size={13}/></button></div>
        {(projectsQuery.data || []).slice(0, 3).map((project) => <button key={project.id} className="recent-project" onClick={() => navigate(`/projects/${project.id}`)}><span className="recent-dot"/><span>{project.projectName}</span><span className="recent-date">{new Date(project.updatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span></button>)}
        {!projectsQuery.data?.length && <div className="sidebar-empty">Your releases will appear here.</div>}
      </div>
      <div className="sidebar-footer"><div className={`api-indicator ${apiReady ? "api-online" : "api-offline"}`}><span className="api-dot"/><div><strong>{healthQuery.isLoading ? "Checking studio" : apiReady ? "Studio online" : "API not connected"}</strong><small>{apiReady ? "Gemini ready" : "Configure server access"}</small></div><Activity size={15}/></div><div className="profile-row"><div className="profile-avatar">TS</div><div><strong>Tushar S.</strong><span>Studio owner</span></div><button aria-label="Workspace menu" className="icon-button" onClick={() => setMenuOpen(!menuOpen)}>···</button>{menuOpen && <div className="profile-menu"><button onClick={() => { navigate("/settings"); setMenuOpen(false); }}>Workspace settings</button><button onClick={() => { navigate("/brand-kit"); setMenuOpen(false); }}>Brand identity</button></div>}</div></div>
    </aside>
    {sidebarOpen && <button className="mobile-scrim" aria-label="Close navigation overlay" onClick={() => setSidebarOpen(false)} />}
    <main className="main-column">
      <header className="topbar"><button className="mobile-menu icon-button" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}><Menu size={20}/></button><div className="breadcrumbs"><span>Moonlight Studio</span><span className="crumb-slash">/</span><strong>{titles[location.pathname] || "Release workspace"}</strong></div><div className="topbar-actions"><div className={`top-status ${apiReady ? "" : "top-status-offline"}`}><span className="api-dot"/>{apiReady ? "Ready to create" : "Connect Gemini"}</div><Button size="sm" className="top-create" onClick={() => navigate("/new")}><Plus size={15}/> Create release</Button><button className="top-avatar" onClick={() => navigate("/settings")} aria-label="Open settings">TS</button></div></header>
      <motion.div key={location.pathname} className="route-content" initial={{ opacity: 0, y: 7 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: "easeOut" }}><Outlet /></motion.div>
      <footer className="app-footer"><span>FRAME® CREATIVE STUDIO</span><span>ONE IDEA. EVERY PLATFORM. READY TO PUBLISH.</span></footer>
    </main>
  </div>;
}
