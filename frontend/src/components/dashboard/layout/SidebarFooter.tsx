import Link from "next/link";
import { ExternalLink } from "lucide-react";

export default function SidebarFooter() {
  return (
    <div className="shrink-0 border-t border-zinc-200 p-4 dark:border-zinc-800">
      <Link
        href="/"
        className="flex items-center justify-center gap-2 rounded-xl border border-zinc-200 px-3 py-3 text-sm font-medium text-zinc-600 transition hover:border-[#A56BB8]/40 hover:bg-[#A56BB8]/10 hover:text-[#89539F] dark:border-zinc-700 dark:text-zinc-300 dark:hover:text-[#D8B8E4]"
      >
        <ExternalLink size={16} />
        Visit Website
      </Link>
    </div>
  );
}
