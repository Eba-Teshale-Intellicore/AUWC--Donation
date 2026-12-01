"use client";

import { Menu, UserRound } from "lucide-react";

interface TopbarProps {
  username: string;
  onMenuClick: () => void;
}

export default function Topbar({ username, onMenuClick }: TopbarProps) {
  const initial = username?.charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-zinc-200 bg-white/95 px-4 backdrop-blur-md sm:px-6 lg:px-8 dark:border-zinc-800 dark:bg-zinc-900/95">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
          className="rounded-lg p-2 text-zinc-600 transition hover:bg-zinc-100 lg:hidden dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <Menu size={21} />
        </button>

        <h1 className="truncate text-base font-bold text-zinc-900 sm:text-lg dark:text-white">
          Admin Dashboard
        </h1>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#A56BB8]/15 text-sm font-bold text-[#89539F] dark:bg-[#A56BB8]/20 dark:text-[#C8A2D8]">
          {initial || <UserRound size={18} />}
        </div>

        <span className="max-w-28 truncate text-sm font-medium text-zinc-700 sm:max-w-none dark:text-zinc-200">
          {username}
        </span>
      </div>
    </header>
  );
}
