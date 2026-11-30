import Link from "next/link";

export default function SidebarBrand() {
  return (
    <div className="flex h-16 items-center border-b border-zinc-200 px-6 dark:border-zinc-800">
      <Link
        href="/dashboard"
        className="text-xl font-bold text-zinc-900 dark:text-white"
      >
        Donation Admin
      </Link>
    </div>
  );
}
