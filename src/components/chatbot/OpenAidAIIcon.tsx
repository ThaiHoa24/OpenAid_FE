import React from "react";
import { HeartHandshake, Sparkles } from "lucide-react";

interface OpenAidAIIconProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function OpenAidAIIcon({
  size = "md",
  className = "",
}: OpenAidAIIconProps) {
  const dimensions = {
    sm: "w-8 h-8 rounded-xl",
    md: "w-10 h-10 rounded-2xl",
    lg: "w-14 h-14 rounded-[20px]",
  }[size];

  const iconSize = {
    sm: "w-4 h-4",
    md: "w-5 h-5",
    lg: "w-7 h-7",
  }[size];

  const sparkleBadge = {
    sm: "w-3.5 h-3.5 -top-1 -right-1",
    md: "w-4 h-4 -top-1 -right-1",
    lg: "w-5 h-5 -top-1 -right-1",
  }[size];

  const sparkleIcon = {
    sm: "w-2 h-2",
    md: "w-2.5 h-2.5",
    lg: "w-3 h-3",
  }[size];

  return (
    <div
      className={`relative inline-flex items-center justify-center bg-forest-700 text-white shadow-subtle border border-forest-600/40 shrink-0 ${dimensions} ${className}`}
      aria-hidden="true"
    >
      <HeartHandshake className={`${iconSize} text-mint-100`} />
      <span
        className={`absolute flex items-center justify-center rounded-full bg-amber-500 text-white ring-2 ring-white ${sparkleBadge}`}
      >
        <Sparkles className={sparkleIcon} />
      </span>
    </div>
  );
}
