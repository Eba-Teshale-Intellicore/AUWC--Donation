import Link from "next/link";

const navigation = [
  {
    name: "Overview",
    href: "/dashboard",
  },
  {
    name: "Staff",
    href: "/dashboard/staff",
  },
  {
    name: "Donations",
    href: "/dashboard/donations",
  },
  {
    name: "Donors",
    href: "/dashboard/donors",
  },
  {
    name: "Reports",
    href: "/dashboard/reports",
  },
];

export default function SidebarNavigation() {
  return (
    <nav className="flex-1 space-y-4 p-4">
      <p className="mb-4 px-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">
        Workspace
      </p>

      {navigation.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="block rounded-lg bg-zinc-100 px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
        >
          {item.name}
        </Link>
      ))}
    </nav>
  );
}
