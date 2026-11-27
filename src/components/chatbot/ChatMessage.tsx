"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  Copy,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import type { ChatFeedback, ChatMessage as ChatMessageType } from "@/types/chatbot";
import { CampaignRecommendationCard } from "./CampaignRecommendationCard";
import { OpenAidAIIcon } from "./OpenAidAIIcon";
import styles from "./chatbot.module.css";

interface ChatMessageProps {
  message: ChatMessageType;
  isTyping: boolean;
  onFeedback: (messageId: string, feedback: ChatFeedback) => void;
  onRegenerate: (messageId: string) => void;
}

/**
 * Safely renders inline formatting: **bold**, *italic*, and [label](/path) links.
 */
function renderInlineText(text: string, keyPrefix: string): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;

    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={key} className="font-semibold text-brand-dark">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={key} className="italic text-brand-muted">
          {part.slice(1, -1)}
        </em>
      );
    }

    const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      const isInternal = href.startsWith("/");
      if (isInternal) {
        return (
          <Link
            key={key}
            href={href}
            className="font-semibold text-forest-700 underline decoration-forest-300 underline-offset-2 hover:text-amber-600 hover:decoration-amber-400 transition-colors"
          >
            {label}
          </Link>
        );
      }
      return (
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-forest-700 underline decoration-forest-300 underline-offset-2 hover:text-amber-600 transition-colors"
        >
          {label}
        </a>
      );
    }

    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

/**
 * Lightweight, safe structured content renderer supporting headings, paragraphs,
 * unordered/ordered lists, and simple markdown tables.
 */
function renderStructuredContent(content: string): React.ReactNode {
  const lines = content.split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let runningOrderNumber = 0;

  while (i < lines.length) {
    const line = lines[i].trim();

    if (!line) {
      i++;
      continue;
    }

    // Heading ### or ##
    if (line.startsWith("### ") || line.startsWith("## ")) {
      const text = line.replace(/^#{2,3}\s+/, "");
      blocks.push(
        <h3
          key={`h-${i}`}
          className="font-heading text-base font-bold text-brand-dark mt-3 mb-2 first:mt-0"
        >
          {renderInlineText(text, `h-${i}`)}
        </h3>
      );
      i++;
      continue;
    }

    // Markdown table
    if (line.startsWith("|") && line.endsWith("|")) {
      const tableLines: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim().startsWith("|") &&
        lines[i].trim().endsWith("|")
      ) {
        tableLines.push(lines[i].trim());
        i++;
      }

      if (tableLines.length >= 2) {
        const parseRow = (row: string) =>
          row
            .slice(1, -1)
            .split("|")
            .map((cell) => cell.trim());

        const headers = parseRow(tableLines[0]);
        const bodyRows = tableLines
          .slice(1)
          .filter((r) => !/^\|[\s:-]+\|$/.test(r.replace(/\|/g, "|")))
          .map(parseRow);

        blocks.push(
          <div
            key={`tbl-${i}`}
            className="my-3 overflow-x-auto rounded-xl border border-brand-border bg-white"
          >
            <table className="w-full text-left text-xs sm:text-[13px] border-collapse">
              <thead>
                <tr className="bg-mint-50/80 border-b border-brand-border">
                  {headers.map((header, hIdx) => (
                    <th
                      key={hIdx}
                      className="px-3.5 py-2.5 font-semibold text-forest-800 whitespace-nowrap"
                    >
                      {renderInlineText(header, `th-${i}-${hIdx}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border/60">
                {bodyRows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className="hover:bg-main-bg/70 transition-colors"
                  >
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="px-3.5 py-2.5 text-brand-dark/90 align-top"
                      >
                        {renderInlineText(cell, `td-${i}-${rIdx}-${cIdx}`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }
    }

    // Unordered list
    if (line.startsWith("- ")) {
      const items: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("- ")) {
        items.push(lines[i].trim().slice(2));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-2 space-y-1.5 pl-1">
          {items.map((item, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2.5 text-sm leading-relaxed text-brand-dark/90"
            >
              <span
                className="w-1.5 h-1.5 rounded-full bg-forest-500 shrink-0 mt-2"
                aria-hidden="true"
              />
              <span className="min-w-0">
                {renderInlineText(item, `ul-${i}-${idx}`)}
              </span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list (preserves accurate numbering & groups numbered sections with child bullets into distinct blocks)
    if (/^\d+\.\s+/.test(line)) {
      const firstMatch = /^(\d+)\.\s+(.*)$/.exec(line);
      const parsedFirstNum = firstMatch ? Number(firstMatch[1]) : 1;
      const firstText = firstMatch ? firstMatch[2] : line;

      // Look ahead past blank lines to see if this numbered item has child bullet items ("- " or "* ")
      let lookAhead = i + 1;
      while (lookAhead < lines.length && !lines[lookAhead].trim()) {
        lookAhead++;
      }
      const hasChildBullets =
        lookAhead < lines.length && /^[-*]\s+/.test(lines[lookAhead].trim());

      if (hasChildBullets) {
        runningOrderNumber =
          parsedFirstNum > runningOrderNumber
            ? parsedFirstNum
            : runningOrderNumber + 1;
        const displayNum = runningOrderNumber;

        i = lookAhead;
        const childBullets: string[] = [];
        while (i < lines.length) {
          const cur = lines[i].trim();
          if (!cur) {
            // Check if next non-empty line is still a bullet
            let nextIdx = i + 1;
            while (nextIdx < lines.length && !lines[nextIdx].trim()) nextIdx++;
            if (
              nextIdx < lines.length &&
              /^[-*]\s+/.test(lines[nextIdx].trim())
            ) {
              i = nextIdx;
              continue;
            }
            break;
          }
          if (/^[-*]\s+/.test(cur)) {
            childBullets.push(cur.replace(/^[-*]\s+/, ""));
            i++;
          } else {
            break;
          }
        }

        blocks.push(
          <div
            key={`section-${i}-${displayNum}`}
            className="my-2.5 rounded-2xl border border-brand-border/80 bg-main-bg/65 p-3.5 sm:p-4 shadow-2xs"
          >
            <div className="flex items-start gap-2.5">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-forest-700 text-white text-xs font-bold shrink-0 mt-0.5">
                {displayNum}
              </span>
              <div className="min-w-0 font-heading text-[15px] sm:text-base font-bold text-brand-dark leading-snug">
                {renderInlineText(firstText, `sec-h-${i}-${displayNum}`)}
              </div>
            </div>
            <ul className="mt-2.5 space-y-1.5 pl-8">
              {childBullets.map((bullet, bIdx) => (
                <li
                  key={bIdx}
                  className="flex items-start gap-2 text-sm leading-relaxed text-brand-dark/90"
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-forest-500 shrink-0 mt-2"
                    aria-hidden="true"
                  />
                  <span className="min-w-0">
                    {renderInlineText(bullet, `sec-b-${i}-${bIdx}`)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
        continue;
      }

      // Standard contiguous ordered list
      const items: Array<{ num: number; text: string }> = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const m = /^(\d+)\.\s+(.*)$/.exec(lines[i].trim());
        const parsedNum = m ? Number(m[1]) : items.length + 1;
        runningOrderNumber =
          parsedNum > runningOrderNumber ? parsedNum : runningOrderNumber + 1;
        items.push({
          num: runningOrderNumber,
          text: m ? m[2] : lines[i].trim(),
        });
        i++;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="my-2 space-y-2 pl-1">
          {items.map((item, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2.5 text-sm leading-relaxed text-brand-dark/90"
            >
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-mint-100 text-forest-700 text-[11px] font-bold shrink-0 mt-0.5">
                {item.num}
              </span>
              <span className="min-w-0">
                {renderInlineText(item.text, `ol-${i}-${idx}`)}
              </span>
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Regular paragraph
    blocks.push(
      <p
        key={`p-${i}`}
        className="text-sm leading-relaxed text-brand-dark/90 my-2 first:mt-0 last:mb-0"
      >
        {renderInlineText(line, `p-${i}`)}
      </p>
    );
    i++;
  }

  return blocks;
}

export function ChatMessage({
  message,
  isTyping,
  onFeedback,
  onRegenerate,
}: ChatMessageProps) {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!message.content) return;
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      showToast("Đã sao chép nội dung phản hồi.", "success");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast("Không thể sao chép vào bộ nhớ tạm.", "error");
    }
  };

  if (message.role === "user") {
    return (
      <div
        className={`flex justify-end ${styles.messageEnter}`}
        data-role="user"
      >
        <div className="max-w-[85%] sm:max-w-[74%] flex flex-col items-end">
          <div className="px-4 py-3 rounded-2xl rounded-tr-md bg-mint-100 text-brand-dark text-sm leading-relaxed shadow-subtle border border-mint-200/70 break-words whitespace-pre-wrap">
            {message.content}
          </div>
          <span className="mt-1 px-1 text-[11px] text-brand-muted/80">
            {message.createdAt}
          </span>
        </div>
      </div>
    );
  }

  // Assistant Error State
  if (message.status === "error") {
    return (
      <div
        className={`flex items-start gap-3.5 ${styles.messageEnter}`}
        data-role="assistant-error"
      >
        <OpenAidAIIcon size="sm" className="mt-0.5" />
        <div className="flex-1 min-w-0 max-w-2xl">
          <div className="p-4 rounded-2xl rounded-tl-md bg-rose-50/90 border border-rose-200 text-rose-900">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-rose-900">
                  Không thể hoàn tất phản hồi
                </p>
                <p className="text-xs sm:text-[13px] text-rose-700 mt-1 leading-relaxed">
                  {message.errorMessage ||
                    "Đã xảy ra gián đoạn tạm thời. Bạn vui lòng thử lại."}
                </p>
                <button
                  type="button"
                  disabled={isTyping}
                  onClick={() => onRegenerate(message.id)}
                  className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-100/70 disabled:opacity-50 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Thử lại</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Normal Assistant Response
  return (
    <div
      className={`group flex items-start gap-3.5 ${styles.messageEnter}`}
      data-role="assistant"
    >
      <OpenAidAIIcon size="sm" className="mt-0.5" />

      <div className="flex-1 min-w-0">
        <div className="rounded-2xl rounded-tl-md bg-white/90 px-4 sm:px-5 py-3.5 sm:py-4 border border-brand-border/75 shadow-subtle">
          <div className="break-words">
            {renderStructuredContent(message.content)}
          </div>

          {message.campaigns && message.campaigns.length > 0 && (
            <div className="mt-4 pt-3.5 border-t border-brand-border/70 space-y-3">
              {message.campaigns.map((campaign, idx) => (
                <CampaignRecommendationCard
                  key={campaign.id}
                  campaign={campaign}
                  index={idx + 1}
                />
              ))}
            </div>
          )}
        </div>

        {/* Action Toolbar */}
        <div className="mt-1.5 flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Sao chép phản hồi"
              title="Sao chép"
              className="inline-flex items-center gap-1 p-1.5 rounded-lg text-brand-muted hover:text-forest-700 hover:bg-mint-50 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-forest-700"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-forest-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onFeedback(message.id, "like")}
              aria-label="Hữu ích"
              aria-pressed={message.feedback === "like"}
              title="Hữu ích"
              className={`inline-flex items-center p-1.5 rounded-lg transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-forest-700 ${
                message.feedback === "like"
                  ? "text-forest-700 bg-mint-100"
                  : "text-brand-muted hover:text-forest-700 hover:bg-mint-50"
              }`}
            >
              <ThumbsUp className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onFeedback(message.id, "dislike")}
              aria-label="Chưa hữu ích"
              aria-pressed={message.feedback === "dislike"}
              title="Chưa hữu ích"
              className={`inline-flex items-center p-1.5 rounded-lg transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-forest-700 ${
                message.feedback === "dislike"
                  ? "text-amber-700 bg-amber-50"
                  : "text-brand-muted hover:text-amber-700 hover:bg-amber-50/70"
              }`}
            >
              <ThumbsDown className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              disabled={isTyping}
              onClick={() => onRegenerate(message.id)}
              aria-label="Tạo lại phản hồi"
              title="Tạo lại phản hồi"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-brand-muted hover:text-forest-700 hover:bg-mint-50 disabled:opacity-40 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-forest-700"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tạo lại</span>
            </button>
          </div>

          <span className="text-[11px] text-brand-muted/75">
            {message.createdAt}
          </span>
        </div>
      </div>
    </div>
  );
}
