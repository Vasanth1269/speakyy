"use client";

import { useState, useEffect, useRef } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";

// ============================================================
// STATS DATA
// ============================================================
const STATS_DATA = [
  {
    id: 1,
    value: "50,000+",
    label: "Active Speakers",
    description: "Join thousands of language enthusiasts worldwide",
  },
  {
    id: 2,
    value: "120+",
    label: "Countries",
    description: "Connect with native speakers from around the globe",
  },
  {
    id: 3,
    value: "95%",
    label: "Fluency Boost",
    description: "Of active participants gain speaking confidence",
  },
  {
    id: 4,
    value: "2,000+",
    label: "Live Voice Rooms",
    description: "Daily conversations hosted across languages",
  },
];

// ============================================================
// COUNTER ANIMATION COMPONENT
// ============================================================
interface CounterProps {
  end: number;
  duration?: number;
  suffix?: string;
  prefix?: string;
  className?: string;
}

const Counter = ({ end, duration = 2, suffix = "", prefix = "", className = "" }: CounterProps) => {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, amount: 0.5 });
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!isInView || reduceMotion) {
      setCount(end);
      return;
    }

    let startTime: number;
    let animationFrame: number;

    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / (duration * 1000), 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.floor(eased * end);
      setCount(current);

      if (progress < 1) {
        animationFrame = requestAnimationFrame(animate);
      } else {
        setCount(end);
      }
    };

    animationFrame = requestAnimationFrame(animate);

    return () => {
      if (animationFrame) cancelAnimationFrame(animationFrame);
    };
  }, [isInView, end, duration, reduceMotion]);

  return (
    <span ref={ref} className={className}>
      {prefix}{count.toLocaleString()}{suffix}
    </span>
  );
};

// ============================================================
// STATS SECTION
// ============================================================
const StatsSection = () => {
  const reduceMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const isInView = useInView(sectionRef, { once: true, amount: 0.2 });

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.15,
        delayChildren: 0.3,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 30, scale: 0.95 },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        duration: 0.6,
        ease: "easeOut" as const,
      },
    },
  };

  return (
    <section
      ref={sectionRef}
      aria-label="Language learning statistics"
      className="relative isolate w-full overflow-hidden bg-[var(--background)] py-16 md:py-20 lg:py-24 border-t border-[var(--border)]"
    >
      {/* World Map Background */}
      <div 
        className="absolute inset-0 pointer-events-none opacity-[0.05]"
        style={{
          backgroundImage: `url('/dotted-map.svg')`,
          backgroundSize: 'contain',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
        }}
      />

      {/* Glow effect */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-[var(--primary)]/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <motion.div
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="text-center mb-12 md:mb-16"
        >
          <h2 className="font-sans font-bold text-3xl md:text-4xl lg:text-5xl text-[var(--text-primary)] mb-4">
            Our Global Community
          </h2>
          <p className="font-sans text-base md:text-lg text-[var(--text-secondary)] max-w-2xl mx-auto">
            Real conversations connecting people across borders every single day
          </p>
        </motion.div>

        {/* Stats Grid */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate={isInView ? "visible" : "hidden"}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 md:gap-8"
        >
          {STATS_DATA.map((stat) => {
            const numericValue = parseInt(stat.value.replace(/,/g, "").replace(/[^0-9]/g, ""));

            return (
              <motion.div
                key={stat.id}
                variants={itemVariants}
                className="relative bg-[var(--surface)] rounded-xl border border-[var(--border)] p-6 md:p-8 text-center hover:border-[var(--primary)]/40 transition-all duration-300 shadow-lg"
              >
                {/* Number */}
                <div className="relative">
                  <div className="text-3xl md:text-4xl lg:text-5xl font-bold font-sans text-[var(--primary)] mb-2">
                    {stat.value.includes("%") ? (
                      <Counter end={numericValue} suffix="%" className="text-[var(--primary)]" />
                    ) : stat.value.includes(",") ? (
                      <Counter end={numericValue} suffix="+" className="text-[var(--primary)]" />
                    ) : (
                      <span className="text-[var(--primary)]">
                        {stat.value}
                      </span>
                    )}
                  </div>
                  
                  {/* Underline */}
                  <div className="w-12 h-0.5 mx-auto bg-[var(--secondary)] rounded-full mb-3" />
                </div>

                {/* Label */}
                <h3 className="font-sans text-lg md:text-xl font-semibold text-[var(--text-primary)] mb-2">
                  {stat.label}
                </h3>

                {/* Description */}
                <p className="font-sans text-sm text-[var(--text-muted)]">
                  {stat.description}
                </p>
              </motion.div>
            );
          })}
        </motion.div>

        {/* Bottom CTA */}
        <motion.div
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
          transition={{ duration: 0.6, delay: 0.8, ease: [0.215, 0.61, 0.355, 1] }}
          className="text-center mt-12 md:mt-16"
        >
          <p className="font-sans text-[var(--text-muted)] text-sm md:text-base">
            Ready to join the conversation?
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 mt-4">
            <button className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[var(--primary)] text-[#FFFFFF] font-sans font-medium transition-all duration-300 hover:bg-[var(--primary-hover)] hover:scale-105 shadow-md">
              Get Started Now
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14" />
                <path d="M12 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default StatsSection;