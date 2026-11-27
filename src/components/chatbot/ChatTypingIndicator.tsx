import React from "react";
import { OpenAidAIIcon } from "./OpenAidAIIcon";
import styles from "./chatbot.module.css";

export function ChatTypingIndicator() {
  return (
    <div
      className={`flex items-start gap-3.5 ${styles.messageEnter}`}
      role="status"
      aria-live="polite"
      aria-label="OpenAid AI đang trả lời"
    >
      <OpenAidAIIcon size="sm" className="mt-0.5" />
      <div className="flex items-center gap-3 px-4 py-3 rounded-2xl rounded-tl-md bg-white border border-brand-border/80 shadow-subtle">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span
            className={`w-2 h-2 rounded-full bg-forest-500 ${styles.typingDot}`}
          />
          <span
            className={`w-2 h-2 rounded-full bg-forest-400 ${styles.typingDot2}`}
          />
          <span
            className={`w-2 h-2 rounded-full bg-forest-300 ${styles.typingDot3}`}
          />
        </div>
        <span className="text-xs font-medium text-brand-muted">
          OpenAid AI đang soạn câu trả lời...
        </span>
      </div>
    </div>
  );
}
