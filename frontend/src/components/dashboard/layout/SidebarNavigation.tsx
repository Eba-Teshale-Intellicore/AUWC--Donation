"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Heart,
  HandCoins,
  FileChartColumn,
} from "lucide-react";

import { useAuth } from "@/context/auth-context";

const navigation = [
  {
    name: "Overview",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "Staff",
    href: "/dashboard/staff",
    icon: Users,
    superuserOnly: true,
  },
  {
    name: "Donations",
    href: "/dashboard/donations",
    icon: HandCoins,
  },
  {
    name: "Donors",
    href: "/dashboard/donors",
    icon: Heart,
  },
  {
    name: "Reports",
    href: "/dashboard/reports",
    icon: FileChartColumn,
  },
];

interface SidebarNavigationProps {
  onNavigate: () => void;
}

export default function SidebarNavigation({
  onNavigate,
}: SidebarNavigationProps) {
  const pathname = usePathname();
  const { user } = useAuth();

  const visibleNavigation = navigation.filter((item) => {
    if (item.superuserOnly) {
      return user?.is_superuser === true;
    }

    return true;
  });

  return (
    <nav className="flex-1 space-y-2 overflow-y-auto p-4">
      <p className="mb-4 px-3 text-[11px] font-bold uppercase tracking-widest text-zinc-400">
        Workspace
      </p>

      {visibleNavigation.map((item) => {
        const isActive =
          item.href === "/dashboard"
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={isActive ? "page" : undefined}
            className={`
              group flex items-center gap-3 rounded-xl px-3 py-3
              text-sm font-medium transition-all duration-200
              ${
                isActive
                  ? "bg-[#A56BB8]/15 text-[#89539F] dark:bg-[#A56BB8]/20 dark:text-[#D8B8E4]"
                  : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
              }
            `}
          >
            <Icon
              size={19}
              className={
                isActive
                  ? "text-[#89539F] dark:text-[#D8B8E4]"
                  : "text-zinc-400 transition-colors group-hover:text-zinc-700 dark:group-hover:text-zinc-200"
              }
            />

            <span>{item.name}</span>

            {isActive && (
              <span className="ml-auto h-2 w-2 rounded-full bg-[#A56BB8]" />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
