"use client";

import React, { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { Bot } from "lucide-react";
import { CHATBOT_BRAND } from "@/constants/chatbot";
import { useFloatingChatButton } from "@/hooks/useFloatingChatButton";
import styles from "./chatbot.module.css";

export function FloatingChatButton() {
  const router = useRouter();
  const [isHovered, setIsHovered] = useState(false);

  const handleActivate = useCallback(() => {
    router.push("/chatbot");
  }, [router]);

  const { isMounted, buttonSize, position, isDragging, isSnapping, handlers } =
    useFloatingChatButton({
      onActivate: handleActivate,
    });

  if (!isMounted) {
    return null;
  }

  // Position tooltip opposite the snapped edge so it never clips outside viewport
  const tooltipPositionClass =
    position.edge === "left"
      ? "left-full ml-3 top-1/2 -translate-y-1/2"
      : position.edge === "top"
      ? "top-full mt-3 left-1/2 -translate-x-1/2"
      : position.edge === "bottom"
      ? "bottom-full mb-3 left-1/2 -translate-x-1/2"
      : "right-full mr-3 top-1/2 -translate-y-1/2";

  const showTooltip = isHovered && !isDragging && !isSnapping;

  return (
    <div
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        width: `${buttonSize}px`,
        height: `${buttonSize}px`,
      }}
      className={`fixed z-50 ${isSnapping ? styles.floatingSnap : ""}`}
    >
      <button
        type="button"
        {...handlers}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocus={() => setIsHovered(true)}
        onBlur={() => setIsHovered(false)}
        draggable={false}
        aria-label={CHATBOT_BRAND.floatingTooltip}
        title={CHATBOT_BRAND.floatingTooltip}
        style={{ touchAction: "none" }}
        className={`relative w-full h-full rounded-full bg-forest-700 text-white border-2 border-mint-100/70 flex items-center justify-center select-none focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-forest-700 ${
          isDragging
            ? "cursor-grabbing scale-105 shadow-float"
            : "cursor-pointer shadow-glow-green hover:bg-forest-800 hover:scale-105 active:scale-95 transition-transform duration-150"
        }`}
      >
        <Bot className="w-6 h-6 sm:w-7 sm:h-7 text-white pointer-events-none" />
        {/* Subtle OpenAid warm amber indicator dot */}
        <span
          className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-amber-500 ring-2 ring-forest-700 pointer-events-none"
          aria-hidden="true"
        />
      </button>

      {/* Hover / Focus Tooltip */}
      <div
        role="tooltip"
        className={`pointer-events-none hidden sm:block absolute whitespace-nowrap px-3 py-1.5 rounded-xl bg-forest-900 text-white text-xs font-semibold shadow-card transition-opacity duration-150 ${tooltipPositionClass} ${
          showTooltip ? "opacity-100" : "opacity-0"
        }`}
      >
        {CHATBOT_BRAND.floatingTooltip}
      </div>
    </div>
  );
}
