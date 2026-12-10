"use client";

import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";

// ============================================================
// FEATURE SECTION - Speake Global Design Tokens
// ============================================================
const FeatureSection = () => {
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
      aria-label="Language learning features"
      className="relative w-full overflow-hidden bg-[var(--background)] py-20 md:py-28 lg:py-32 border-t border-[var(--border)]"
    >
      {/* Subtle grid pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:60px_60px] pointer-events-none" />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-[45%_55%] gap-16 lg:gap-28 xl:gap-32 items-center">
          
          {/* ============================================================
              LEFT SIDE - Product Mockup (Speake Theme)
              ============================================================ */}
          <motion.div
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
            transition={{ duration: 0.7, ease: [0.215, 0.61, 0.355, 1] }}
            className="order-2 lg:order-1"
          >
            <div 
              className="relative rounded-2xl overflow-hidden bg-[var(--surface)] border border-[var(--border)] shadow-2xl"
              style={{ maxWidth: 500 }}
            >
              {/* Image Container - Two portraits side by side */}
              <div className="flex h-[520px]">
                {/* Left Person */}
                <div className="w-1/2 h-full overflow-hidden bg-[var(--surface-muted)]">
                  <img
                    src="/landing-image.png"
                    alt="Person 1"
                    className="w-full h-full object-cover object-center"
                    loading="lazy"
                  />
                </div>
                
                {/* Right Person */}
                <div className="w-1/2 h-full overflow-hidden bg-[var(--surface-muted)]">
                  <img
                    src="/landing-image2.png"
                    alt="Person 2"
                    className="w-full h-full object-cover object-center"
                    loading="lazy"
                  />
                </div>
              </div>

              {/* Glassmorphism Chat Bubble - Bottom */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5, duration: 0.5 }}
                className="absolute bottom-6 left-1/2 -translate-x-1/2 w-[88%] bg-[var(--surface)]/90 backdrop-blur-md rounded-xl px-5 py-4 border border-[var(--border)] shadow-xl"
              >
                <div className="space-y-2.5">
                  {/* Jorge's message */}
                  <div className="flex items-start gap-2">
                    <span className="text-xs font-semibold text-[var(--secondary)] min-w-[45px]">
                      Jorge
                    </span>
                    <p className="text-sm text-[var(--text-primary)]">
                      Amazing! I hope to visit someday!
                    </p>
                  </div>
                  
                  {/* Divider */}
                  <div className="w-full h-px bg-[var(--border)]" />
                  
                  {/* Yuki's message */}
                  <div className="flex items-start gap-2">
                    <span className="text-xs font-semibold text-[var(--primary)] min-w-[45px]">
                      Yuki
                    </span>
                    <p className="text-sm text-[var(--text-primary)]">
                      はい。 来てください！
                    </p>
                  </div>
                </div>
              </motion.div>

              {/* Decorative gradient overlay */}
              <div className="absolute top-0 left-0 right-0 h-20 bg-gradient-to-b from-[var(--background)]/40 to-transparent pointer-events-none" />
              <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-[var(--background)]/40 to-transparent pointer-events-none" />
            </div>
          </motion.div>

          {/* ============================================================
              RIGHT SIDE - Content
              ============================================================ */}
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate={isInView ? "visible" : "hidden"}
            className="order-1 lg:order-2 space-y-6"
          >
            {/* Eyebrow Label */}
            <motion.p 
              variants={itemVariants} 
              className="text-xs font-semibold tracking-[0.15em] text-[var(--secondary)] uppercase"
            >
              Live Voice & Real Conversations
            </motion.p>

            {/* Headline */}
            <motion.h2 
              variants={itemVariants} 
              className="font-sans font-extrabold text-4xl sm:text-5xl lg:text-6xl text-[var(--text-primary)] leading-tight tracking-tight"
            >
              Connect Your{" "}
              <span className="text-[var(--primary)]">
                Way
              </span>
            </motion.h2>

            {/* Description */}
            <motion.p 
              variants={itemVariants} 
              className="font-sans text-lg leading-relaxed text-[var(--text-secondary)] max-w-lg"
            >
              Meet native speakers around the world through live voice rooms, interactive chat, and community connection. Practice real speaking, anytime.
            </motion.p>
          </motion.div>

        </div>
      </div>
    </section>
  );
};

export default FeatureSection;