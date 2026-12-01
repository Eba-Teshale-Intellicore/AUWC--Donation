import LogoutButton from "@/app/(admin)/(auth)/login/logoutButton";
import { HandHeart } from "lucide-react";

interface WelcomeSectionProps {
  username: string;
}

export default function WelcomeSection({ username }: WelcomeSectionProps) {
  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <HandHeart size={23} className="text-[#A56BB8]" />

            <h2 className="text-xl font-bold text-zinc-900 sm:text-2xl dark:text-white">
              Overview
            </h2>
          </div>

          <p className="mt-2 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
            Welcome to your donation platform administration,{" "}
            <strong className="font-semibold text-zinc-800 dark:text-zinc-200">
              {username}
            </strong>
            .
          </p>
        </div>

        <div className="shrink-0">
          <LogoutButton />
        </div>
      </div>
    </section>
  );
}
