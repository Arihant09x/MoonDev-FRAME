import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { Toaster } from "sonner";
import { AppShell } from "./components/AppShell";
import { readSetting } from "./lib/db";
import { getConfiguredApiBase, setApiBase } from "./lib/api";

const client = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, refetchOnWindowFocus: false }, mutations: { retry: false } } });
const Dashboard = lazy(() => import("./pages/Dashboard").then((module) => ({ default: module.Dashboard })));
const NewRelease = lazy(() => import("./pages/NewRelease").then((module) => ({ default: module.NewRelease })));
const Projects = lazy(() => import("./pages/Projects").then((module) => ({ default: module.Projects })));
const BrandKitPage = lazy(() => import("./pages/BrandKit").then((module) => ({ default: module.BrandKitPage })));
const Settings = lazy(() => import("./pages/Settings").then((module) => ({ default: module.Settings })));
const Workspace = lazy(() => import("./pages/Workspace").then((module) => ({ default: module.Workspace })));
function LoadingPage() { return <div className="boot-screen"><span className="boot-mark">F</span><div className="boot-line"/></div>; }
function ApiBaseLoader() {
  const [ready, setReady] = useState(false);
  useEffect(() => { readSetting("api-base", getConfiguredApiBase()).then((value) => { setApiBase(value); setReady(true); }).catch(() => setReady(true)); }, []);
  if (!ready) return <div className="boot-screen"><span className="boot-mark">F</span><div className="boot-line"/></div>;
  return <BrowserRouter><Suspense fallback={<LoadingPage/>}><Routes><Route element={<AppShell/>}><Route index element={<Dashboard/>}/><Route path="new" element={<NewRelease/>}/><Route path="projects" element={<Projects/>}/><Route path="projects/:id" element={<Workspace/>}/><Route path="brand-kit" element={<BrandKitPage/>}/><Route path="settings" element={<Settings/>}/><Route path="*" element={<Navigate to="/" replace/>}/></Route></Routes></Suspense><Toaster position="bottom-right" theme="dark" richColors closeButton/></BrowserRouter>;
}
export function App() { return <QueryClientProvider client={client}><MotionConfig reducedMotion="user"><ApiBaseLoader/></MotionConfig></QueryClientProvider>; }
