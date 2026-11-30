import LogoutButton from "@/app/(admin)/(auth)/login/logoutButton";

interface WelcomeSectionProps {
  username: string;
}

export default function WelcomeSection({ username }: WelcomeSectionProps) {
  return (
    <section>
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">
          Overview
        </h2>

        <LogoutButton />
      </div>

      <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
        Welcome to your donation platform administration,{" "}
        <strong>{username}</strong>!
      </p>
    </section>
  );
}
