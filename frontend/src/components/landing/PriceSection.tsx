"use client";

import { useState, useCallback, useRef } from "react";
import { motion, useInView } from "framer-motion";
import { Check, Sparkles, ArrowRight } from "lucide-react";

// ============================================================
// PRICING SECTION - Speake Global Design Tokens
// ============================================================

type PricingPlan = {
  name: string;
  description: string;
  monthlyPrice: number | string | null;
  yearlyPrice: number | null;
  buttonLabel: string;
  isPopular?: boolean;
  features: string[];
};

const PRICING_PLANS: PricingPlan[] = [
  {
    name: "Starter",
    description: "Perfect for discovering voice rooms and making connections",
    monthlyPrice: "Free",
    yearlyPrice: 0,
    buttonLabel: "Get Started Free",
    features: [
      "Join public live voice rooms",
      "Listen and participate in open conversations",
      "Send & accept friend requests",
      "Basic private messaging",
    ],
  },
  {
    name: "Pro Speaker",
    description: "For active users who want unlimited host features & custom rooms",
    monthlyPrice: 12,
    yearlyPrice: 120,
    buttonLabel: "Start Pro Speaker",
    isPopular: true,
    features: [
      "Create & host unlimited live voice rooms",
      "Stage access priority & host controls",
      "Unlimited private voice & text messaging",
      "Custom language badges & profile highlight",
      "Priority room recommendations",
    ],
  },
  {
    name: "Community",
    description: "Ideal for language clubs and large conversation groups",
    monthlyPrice: 29,
    yearlyPrice: 290,
    buttonLabel: "Create Community",
    features: [
      "All Pro Speaker features",
      "Branded group voice rooms",
      "Moderation and co-host capabilities",
      "Dedicated community space",
      "Analytics on room attendance",
    ],
  },
];

// ============================================================
// BILLING TOGGLE COMPONENT
// ============================================================
const BillingToggle = ({
  isYearly,
  onChange,
}: {
  isYearly: boolean;
  onChange: () => void;
}) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isYearly}
      aria-label="Toggle yearly billing"
      onClick={onChange}
      className="relative h-8 w-14 shrink-0 cursor-pointer rounded-full border border-[var(--border)] bg-[var(--surface-muted)] transition-colors duration-200 ease focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
    >
      <span
        aria-hidden="true"
        className={`absolute top-0.5 left-0.5 size-7 rounded-full bg-[var(--primary)] transition-transform duration-200 ease-out ${
          isYearly ? "translate-x-6" : "translate-x-0"
        }`}
      />
    </button>
  );
};

// ============================================================
// FEATURE ITEM COMPONENT
// ============================================================
const FeatureItem = ({ label }: { label: string }) => {
  return (
    <li className="flex items-center gap-2.5">
      <span className="flex shrink-0 items-center justify-center w-5 h-5 rounded-full bg-[var(--secondary)]/15 text-[var(--secondary)]">
        <Check className="w-3.5 h-3.5" />
      </span>
      <span className="min-w-0 flex-1 text-sm font-normal text-[var(--text-secondary)]">
        {label}
      </span>
    </li>
  );
};

// ============================================================
// MAIN PRICING SECTION
// ============================================================
const PricingSection = () => {
  const [isYearly, setIsYearly] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const isInView = useInView(sectionRef, { once: true, amount: 0.1 });

  const toggleBillingCycle = useCallback(() => {
    setIsYearly((current) => !current);
  }, []);

  const getDisplayPrice = (
    monthlyPrice: number | string | null,
    yearlyPrice: number | null,
  ) => {
    if (typeof monthlyPrice === "string") return monthlyPrice;
    if (monthlyPrice === null || yearlyPrice === null) return null;
    return isYearly ? yearlyPrice : monthlyPrice;
  };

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
      aria-label="Pricing plans"
      className="relative w-full overflow-hidden bg-[var(--background)] py-16 md:py-20 lg:py-28 border-t border-[var(--border)]"
    >
      {/* Subtle grid pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:60px_60px] pointer-events-none" />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center mb-12 md:mb-16">
          {/* Badge */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--secondary)]/30 bg-[var(--surface)] px-4 py-1.5 mb-4 shadow-sm"
          >
            <Sparkles className="w-4 h-4 text-[var(--secondary)]" />
            <span className="text-xs font-semibold text-[var(--secondary)] uppercase tracking-wider">
              Simple Access Plans
            </span>
          </motion.div>

          {/* Heading */}
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="font-sans font-extrabold text-3xl md:text-4xl lg:text-5xl text-[var(--text-primary)] leading-tight mb-4"
          >
            Choose Your Speaking{" "}
            <span className="text-[var(--primary)]">Journey</span>
          </motion.h2>

          {/* Description */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="text-base md:text-lg text-[var(--text-secondary)] max-w-2xl mx-auto"
          >
            Join free voice rooms anytime or unlock unlimited room creation and hosting tools.
          </motion.p>
        </div>

        {/* Billing Toggle */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="flex items-center justify-center gap-4 mb-12"
        >
          <span className={`text-sm font-medium transition-colors duration-200 ${
            !isYearly ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"
          }`}>
            Monthly
          </span>
          <BillingToggle isYearly={isYearly} onChange={toggleBillingCycle} />
          <span className={`text-sm font-medium transition-colors duration-200 ${
            isYearly ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"
          }`}>
            Yearly
            <span className="ml-1.5 text-xs text-[var(--secondary)] font-semibold">
              (Save 20%)
            </span>
          </span>
        </motion.div>

        {/* Pricing Cards */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate={isInView ? "visible" : "hidden"}
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          {PRICING_PLANS.map((plan) => {
            const price = getDisplayPrice(plan.monthlyPrice, plan.yearlyPrice);
            const isPopular = plan.isPopular;

            return (
              <motion.div
                key={plan.name}
                variants={itemVariants}
                className={`relative flex flex-col rounded-2xl border p-6 md:p-8 transition-all duration-300 ${
                  isPopular
                    ? "border-[var(--primary)] bg-[var(--surface)] shadow-xl shadow-[var(--primary)]/10 ring-1 ring-[var(--primary)]"
                    : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border)]/80 shadow-md"
                }`}
              >
                {isPopular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary)] px-4 py-1 text-xs font-semibold text-[#FFFFFF] shadow-sm">
                      <Sparkles className="w-3.5 h-3.5" />
                      Most Popular
                    </span>
                  </div>
                )}

                {/* Plan Name */}
                <h3 className="text-lg font-bold text-[var(--text-primary)] mb-1">
                  {plan.name}
                </h3>
                <p className="text-sm text-[var(--text-muted)] mb-4 min-h-[40px]">
                  {plan.description}
                </p>

                {/* Price */}
                <div className="mb-6">
                  {typeof price === "string" ? (
                    <span className="text-4xl font-extrabold text-[var(--text-primary)]">
                      {price}
                    </span>
                  ) : price === null ? (
                    <span className="text-3xl font-bold text-[var(--text-primary)]">
                      Custom
                    </span>
                  ) : (
                    <div className="flex items-baseline gap-1">
                      <span className="text-4xl font-extrabold text-[var(--text-primary)]">
                        ${price}
                      </span>
                      <span className="text-sm text-[var(--text-muted)]">
                        /{isYearly ? "year" : "month"}
                      </span>
                    </div>
                  )}
                </div>

                {/* Features */}
                <ul className="flex-1 space-y-3 mb-6">
                  {plan.features.map((feature) => (
                    <FeatureItem key={feature} label={feature} />
                  ))}
                </ul>

                {/* Button */}
                <button
                  className={`w-full py-3 rounded-xl font-medium transition-all duration-300 ${
                    isPopular
                      ? "bg-[var(--primary)] text-[#FFFFFF] hover:bg-[var(--primary-hover)] shadow-md hover:scale-[1.02]"
                      : "bg-[var(--surface-muted)] text-[var(--text-primary)] border border-[var(--border)] hover:bg-[var(--surface-muted)]/80"
                  }`}
                >
                  <span className="inline-flex items-center justify-center gap-2 w-full">
                    {plan.buttonLabel}
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </button>
              </motion.div>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
};

export default PricingSection;