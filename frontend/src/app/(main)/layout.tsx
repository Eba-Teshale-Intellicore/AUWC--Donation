import type { ReactNode } from "react";
import Header from "@/components/header/header";
import Footer from "@/components/footer/footer";

export default function MainLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 dark:bg-black">
      <Header />

      <main className="flex-1">{children}</main>

      <Footer />
    </div>
  );
}
