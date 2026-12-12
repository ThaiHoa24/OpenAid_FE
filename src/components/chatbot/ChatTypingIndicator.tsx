import React from "react";
import { OpenAidAIIcon } from "./OpenAidAIIcon";
import styles from "./chatbot.module.css";

export function ChatTypingIndicator() {
  return (
    <div
      className={`flex items-center gap-3.5 ${styles.messageEnter}`}
      role="status"
      aria-live="polite"
      aria-label="OpenAid AI đang trả lời"
    >
      <OpenAidAIIcon size="sm" className="shrink-0" />
      <div className="flex items-center gap-2.5 py-1">
        <div className="flex items-center gap-1" aria-hidden="true">
          <span
            className={`w-1.5 h-1.5 rounded-full bg-forest-600 ${styles.typingDot}`}
          />
          <span
            className={`w-1.5 h-1.5 rounded-full bg-forest-500 ${styles.typingDot2}`}
          />
          <span
            className={`w-1.5 h-1.5 rounded-full bg-forest-400 ${styles.typingDot3}`}
          />
        </div>
        <span className="text-sm text-brand-muted">
          OpenAid AI đang suy nghĩ...
        </span>
      </div>
    </div>
  );
}
