"use client";

import React from "react";
import { CHATBOT_BRAND, SUGGESTED_PROMPTS } from "@/constants/chatbot";
import { useAuth } from "@/hooks/useAuth";
import { OpenAidAIIcon } from "./OpenAidAIIcon";
import { SuggestedPromptCard } from "./SuggestedPromptCard";
import styles from "./chatbot.module.css";

interface ChatWelcomeProps {
  onSelectPrompt: (prompt: string) => void;
}

function getGreetingTitle(fullName?: string | null): string {
  if (!fullName) return CHATBOT_BRAND.welcomeTitle;
  const parts = fullName.trim().split(/\s+/);
  const shortName = parts[parts.length - 1];
  if (!shortName) return CHATBOT_BRAND.welcomeTitle;
  return `Xin chào ${shortName}, tôi có thể giúp gì cho bạn?`;
}

export function ChatWelcome({ onSelectPrompt }: ChatWelcomeProps) {
  const { user } = useAuth();
  const greetingTitle = getGreetingTitle(user?.fullName || user?.name);

  return (
    <div
      className={`flex-1 overflow-y-auto ${styles.chatScroll} ${styles.welcomeAura}`}
    >
      <div className="min-h-full w-full max-w-[850px] mx-auto px-4 sm:px-6 py-8 sm:py-10 flex flex-col items-center justify-center">
        {/* Hero Greeting */}
        <div className={`text-center max-w-xl mx-auto mb-7 sm:mb-9 ${styles.fadeUp}`}>
          <div className="inline-flex items-center justify-center mb-4">
            <OpenAidAIIcon size="lg" />
          </div>

          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-brand-dark tracking-tight leading-tight">
            {greetingTitle}
          </h1>

          <p className="mt-2.5 text-sm sm:text-[15px] text-brand-muted leading-relaxed">
            {CHATBOT_BRAND.welcomeSubtitle}
          </p>
        </div>

        {/* 2x2 Suggested Prompt Cards */}
        <div
          className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4"
          aria-label="Gợi ý câu hỏi nhanh"
        >
          {SUGGESTED_PROMPTS.map((item, idx) => (
            <SuggestedPromptCard
              key={item.id}
              item={item}
              index={idx}
              onSelect={onSelectPrompt}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
