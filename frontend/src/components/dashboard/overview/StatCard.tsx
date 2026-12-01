import type { ReactNode } from "react";

interface StatCardProps {
  title: string;
  value: string;
  description?: string;
  icon?: ReactNode;
}

export default function StatCard({
  title,
  value,
  description,
  icon,
}: StatCardProps) {
  return (
    <div className="group rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#A56BB8]/40 hover:shadow-md sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
          {title}
        </p>

        {icon && (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#A56BB8]/10 text-[#89539F] dark:bg-[#A56BB8]/20 dark:text-[#D8B8E4]">
            {icon}
          </div>
        )}
      </div>

      <h3 className="mt-4 break-words text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
        {value}
      </h3>

      {description && (
        <p className="mt-2 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
          {description}
        </p>
      )}
    </div>
  );
}
