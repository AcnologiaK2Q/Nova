"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useNova } from "@/lib/store";
import { TopBar } from "./topbar";
import { Sidebar } from "./sidebar";
import { CommandBar } from "@/components/core/command-bar";
import { CommandPalette } from "@/components/core/command-palette";
import { DialogHost } from "@/components/dialogs";

function Ambient() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="bg-grid absolute inset-0" />
      <div className="absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-primary/[0.05] blur-[120px]" />
      <div className="absolute bottom-0 right-0 h-[420px] w-[520px] rounded-full bg-violet/[0.04] blur-[120px]" />
      <div className="absolute bottom-10 left-0 h-[320px] w-[420px] rounded-full bg-teal/[0.035] blur-[110px]" />
    </div>
  );
}

/**
 * The persisted store rehydrates from localStorage on the client, so the
 * server-rendered HTML (seed data) can differ from the client's first render
 * (saved data). That mismatch makes React throw a hydration error and
 * regenerate the tree. Rendering a stable skeleton until hydration finishes
 * keeps the two in lockstep.
 */
function useHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setHydrated(useNova.persist.hasHydrated());
    const unsub = useNova.persist.onFinishHydration(() => setHydrated(true));
    return unsub;
  }, []);
  return hydrated;
}

function ShellSkeleton() {
  return (
    <>
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-white/[0.06] bg-[#060a13]/70 px-3 sm:px-4">
        <div className="h-8 w-8 animate-pulse rounded-lg bg-white/[0.04]" />
        <div className="h-5 w-36 animate-pulse rounded-md bg-white/[0.04]" />
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="hidden w-[216px] shrink-0 animate-pulse border-r border-white/[0.06] bg-[#060a13]/70 sm:block" />
        <main className="min-w-0 flex-1 p-4 sm:p-5">
          <div className="mx-auto max-w-[1440px] animate-pulse">
            <div className="grid grid-cols-12 gap-4">
              <div className="col-span-12 h-40 rounded-2xl border border-white/[0.05] bg-white/[0.02] lg:col-span-3" />
              <div className="col-span-12 h-96 rounded-2xl border border-white/[0.05] bg-white/[0.02] lg:col-span-6" />
              <div className="col-span-12 h-40 rounded-2xl border border-white/[0.05] bg-white/[0.02] lg:col-span-3" />
            </div>
          </div>
        </main>
      </div>
    </>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const hydrated = useHydrated();
  const toggleSidebar = () =>
    useNova.getState().setSidebarCollapsed(!useNova.getState().settings.sidebarCollapsed);

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <Ambient />
      {hydrated ? (
        <>
          <TopBar onToggleSidebar={toggleSidebar} />
          <div className="flex min-h-0 flex-1">
            <Sidebar />
            <main className="relative min-w-0 flex-1 overflow-y-auto pb-36">{children}</main>
          </div>
          <CommandBar />
          <CommandPalette />
          <DialogHost />
        </>
      ) : (
        <ShellSkeleton />
      )}
    </div>
  );
}
