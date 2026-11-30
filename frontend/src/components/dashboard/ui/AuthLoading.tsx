import { LoaderCircle } from "lucide-react";

export default function AuthLoading() {
  return (
    <main className="flex min-h-screen items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <LoaderCircle className="h-8 w-8 animate-spin text-blue-600" />

        <p className="text-zinc-900 dark:text-white">
          Verifying authentication...
        </p>
      </div>
    </main>
  );
}
