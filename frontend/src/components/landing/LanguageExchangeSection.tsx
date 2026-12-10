"use client";

import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";

// ============================================================
// LANGUAGE EXCHANGE SECTION - Speake Global Design Tokens
// ============================================================
const LanguageExchangeSection = () => {
  const reduceMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const isInView = useInView(sectionRef, { once: true, amount: 0.2 });

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.2,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.6,
        ease: "easeOut" as const,
      },
    },
  };

  return (
    <section
      ref={sectionRef}
      aria-label="Language exchange features"
      className="relative w-full overflow-hidden bg-[var(--background)] py-20 md:py-28 lg:py-32 border-t border-[var(--border)]"
    >
      {/* Subtle grid pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:60px_60px] pointer-events-none" />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:gap-24">
          
          {/* ============================================================
              LEFT SIDE - Content
              ============================================================ */}
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate={isInView ? "visible" : "hidden"}
            className="order-1"
          >
            {/* Eyebrow Label */}
            <motion.p 
              variants={itemVariants} 
              className="mb-4 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--secondary)]"
            >
              Language Exchange
            </motion.p>

            {/* Heading */}
            <motion.h2 
              variants={itemVariants} 
              className="font-sans font-extrabold text-4xl sm:text-5xl text-[var(--text-primary)] leading-tight tracking-tight mb-6"
            >
              Mutually Beneficial{" "}
              <span className="text-[var(--primary)]">Learning</span>
            </motion.h2>

            {/* Paragraph 1 */}
            <motion.p 
              variants={itemVariants} 
              className="font-sans text-base sm:text-lg leading-relaxed text-[var(--text-secondary)] max-w-lg mb-4"
            >
              Native speakers teach you their language, while you teach them yours. It's that simple!
            </motion.p>

            {/* Paragraph 2 */}
            <motion.p 
              variants={itemVariants} 
              className="font-sans text-base sm:text-lg leading-relaxed text-[var(--text-secondary)] max-w-lg"
            >
              Built-in features for voice rooms, direct messaging, and friend connections make real conversations fluid and enjoyable.
            </motion.p>
          </motion.div>

          {/* ============================================================
              RIGHT SIDE - Image Mockup
              ============================================================ */}
          <motion.div
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
            transition={{
              duration: 0.7,
              ease: [0.215, 0.61, 0.355, 1],
            }}
            className="relative order-2 flex items-center justify-center lg:justify-end"
          >
            <div className="relative w-full max-w-[520px] lg:max-w-[560px] rounded-2xl overflow-hidden border border-[var(--border)] bg-[var(--surface)] p-2 shadow-2xl">
              <img
                src="/language-exchange-feature.png"
                alt="Language exchange feature showcase"
                width={560}
                height={480}
                className="w-full object-contain rounded-xl max-h-[520px]"
                loading="lazy"
              />
            </div>
          </motion.div>

        </div>
      </div>
    </section>
  );
};

export default LanguageExchangeSection;