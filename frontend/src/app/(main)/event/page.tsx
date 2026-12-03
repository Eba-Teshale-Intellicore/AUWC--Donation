"use client";

import Image from "next/image";
import { motion } from "framer-motion";

export default function Event() {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-black dark:text-white">
      <main>
        <section className="relative h-[280px] overflow-hidden bg-zinc-900 sm:h-[320px] lg:h-[360px]">
          <Image
            src="/event3.jpg"
            alt="Community members supporting a shared mission"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />

          {/* <div className="absolute inset-0 bg-gradient-to-r from-[#241024]/80 via-[#521842]/55 to-[#241024]/70" /> */}

          <motion.div
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center text-white"
          >
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Make a Difference Today
            </h1>

            <p className="mt-4 max-w-2xl text-sm text-white/90 sm:text-base lg:text-lg">
              Together, we can support our community and create a better future.
            </p>
          </motion.div>
        </section>
      </main>
    </div>
  );
}
