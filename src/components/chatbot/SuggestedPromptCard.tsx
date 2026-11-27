import React from "react";
import {
  ArrowUpRight,
  HeartHandshake,
  MapPin,
  PackageCheck,
  Users,
} from "lucide-react";
import type { SuggestedPrompt, SuggestedPromptIcon } from "@/types/chatbot";
import styles from "./chatbot.module.css";

interface SuggestedPromptCardProps {
  item: SuggestedPrompt;
  index: number;
  onSelect: (prompt: string) => void;
}

const ICON_MAP: Record<SuggestedPromptIcon, React.ComponentType<{ className?: string }>> = {
  MapPin,
  HeartHandshake,
  Users,
  PackageCheck,
};

const STAGGER_CLASSES = [
  styles.stagger1,
  styles.stagger2,
  styles.stagger3,
  styles.stagger4,
];

export function SuggestedPromptCard({
  item,
  index,
  onSelect,
}: SuggestedPromptCardProps) {
  const Icon = ICON_MAP[item.icon];
  const staggerClass = STAGGER_CLASSES[index % STAGGER_CLASSES.length];

  return (
    <button
      type="button"
      onClick={() => onSelect(item.prompt)}
      className={`group text-left flex flex-col justify-between p-4 sm:p-5 rounded-2xl bg-white border border-brand-border shadow-subtle hover:shadow-card hover:border-forest-300 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-700 ${staggerClass}`}
    >
      <div className="flex items-start justify-between gap-3 mb-2.5">
        <div className="w-10 h-10 rounded-xl bg-mint-50 border border-mint-100 flex items-center justify-center text-forest-700 group-hover:bg-forest-700 group-hover:text-white group-hover:border-forest-700 transition-colors duration-200 shrink-0">
          <Icon className="w-5 h-5" />
        </div>
        <ArrowUpRight className="w-4 h-4 text-brand-muted/60 group-hover:text-forest-700 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0 mt-1" />
      </div>

      <div>
        <h3 className="font-heading text-sm sm:text-[15px] font-bold text-brand-dark group-hover:text-forest-700 transition-colors">
          {item.title}
        </h3>
        <p className="text-xs sm:text-[13px] text-brand-muted mt-1 leading-relaxed">
          {item.description}
        </p>
      </div>

      <p className="mt-3 pt-2.5 border-t border-brand-border/60 text-xs font-medium text-forest-700/90 line-clamp-1">
        “{item.prompt}”
      </p>
    </button>
  );
}
