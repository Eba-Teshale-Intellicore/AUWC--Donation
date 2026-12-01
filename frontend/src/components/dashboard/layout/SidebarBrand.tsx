import Link from "next/link";
import { HeartHandshake } from "lucide-react";

export default function SidebarBrand() {
  return (
    <Link href="/dashboard" className="flex min-w-0 items-center gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#A56BB8] text-white shadow-sm">
        <HeartHandshake size={20} />
      </div>

      <div className="min-w-0">
        <p className="truncate text-base font-bold text-zinc-900 dark:text-white">
          Fellowship Fund
        </p>
        <p className="text-[11px] font-medium tracking-wide text-zinc-500 dark:text-zinc-400">
          ADMINISTRATION
        </p>
      </div>
    </Link>
  );
}
