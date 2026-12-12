"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const CtaCard = React.forwardRef(function CtaCard(
  {
    className,
    imageSrc,
    title,
    description,
    inputPlaceholder = "Email address",
    buttonText,
    onButtonClick,
    ...props
  },
  ref,
) {
  const [email, setEmail] = React.useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    onButtonClick?.(email);
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.15, delayChildren: 0.1 },
    },
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: { type: "spring", stiffness: 100, damping: 14 },
    },
  };

  return (
    <div
      ref={ref}
      className={cn(
        "relative w-full overflow-hidden glass-mesh-card shadow-elevated",
        "min-h-[420px] sm:min-h-[460px]",
        className,
      )}
      {...props}
    >
      <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${imageSrc})` }} aria-hidden />
      <div className="absolute inset-0 bg-gradient-to-tr from-black/85 via-black/65 to-black/40" />

      <motion.div
        variants={containerVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.4 }}
        className="relative z-10 flex h-full min-h-[420px] flex-col justify-end gap-8 p-8 sm:min-h-[460px] sm:p-12 lg:p-16"
      >
        <div className="max-w-2xl">
          <motion.h2 variants={itemVariants} className="text-3xl font-semibold tracking-tight text-white sm:text-4xl lg:text-5xl">
            {title}
          </motion.h2>
          <motion.p variants={itemVariants} className="mt-4 text-base text-neutral-200 sm:text-lg">
            {description}
          </motion.p>
        </div>

        <motion.form
          variants={itemVariants}
          onSubmit={handleSubmit}
          className="flex w-full max-w-xl flex-col gap-3 sm:flex-row"
        >
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={inputPlaceholder}
            className="h-12 flex-grow border-neutral-700 bg-neutral-900/60 text-white placeholder:text-neutral-400 backdrop-blur"
            aria-label={inputPlaceholder}
            required
          />
          <Button type="submit" size="lg" className="group h-12 gap-2 glass-mesh-btn bg-white px-6 text-black hover:bg-neutral-200">
            {buttonText}
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Button>
        </motion.form>
      </motion.div>
    </div>
  );
});

CtaCard.displayName = "CtaCard";

export { CtaCard };

