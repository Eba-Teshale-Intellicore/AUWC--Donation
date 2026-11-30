import type { ReactNode } from "react";

import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

interface DashboardShellProps {
  children: ReactNode;
  username: string;
}

export default function DashboardShell({
  children,
  username,
}: DashboardShellProps) {
  return (
    <div className="flex min-h-screen bg-zinc-100 dark:bg-black">
      <Sidebar />

      <div className="ml-64 flex min-w-0 flex-1 flex-col">
        <Topbar username={username} />

        <main className="flex-1 p-8">{children}</main>
      </div>
    </div>
  );
}
