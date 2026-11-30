import Link from "next/link";

export default function SidebarFooter() {
  return (
    <div className="border-t border-zinc-200 p-4 dark:border-zinc-800">
      <Link
        href="/"
        className="block rounded-lg bg-zinc-100 px-3 py-2 text-center text-sm text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
      >
        Visit Website
      </Link>
    </div>
  );
}
