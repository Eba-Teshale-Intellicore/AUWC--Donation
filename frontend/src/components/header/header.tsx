// Header.tsx

import Image from "next/image";
import Link from "next/link";

export default function Header() {
  return (
    <header className="sticky top-0 z-30 flex w-full items-center border-b border-zinc-200 bg-zinc-100 px-6 dark:border-zinc-800 dark:bg-black">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="AUWC home">
          <Image
            src="/logos.jpg"
            alt="AUWC logo"
            width={80}
            height={80}
            priority
            className="h-auto w-20 object-contain"
          />
        </Link>

        <Image
          src="/hotk.jpg"
          alt="Hope of the Kingdom logo"
          width={100}
          height={80}
          priority
          className="h-auto w-20 object-contain"
        />
      </div>
    </header>
  );
}
