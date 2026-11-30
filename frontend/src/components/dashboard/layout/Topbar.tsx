import { UserRound } from "lucide-react";

interface TopbarProps {
  username: string;
}

export default function Topbar({ username }: TopbarProps) {
  const initial = username.charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-zinc-200 bg-white px-8 dark:border-zinc-800 dark:bg-zinc-900">
      <h1 className="text-lg font-semibold text-zinc-900 dark:text-white">
        Admin Dashboard
      </h1>

      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-100 text-sm font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-white">
          {initial || <UserRound size={18} />}
        </div>

        <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
          {username}
        </span>
      </div>
    </header>
  );
}
