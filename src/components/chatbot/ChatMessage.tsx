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
import type {
  ChatFeedback,
  ChatMessage as ChatMessageType,
} from "@/types/chatbot";
import { hasRepeatedCampaignList } from "@/lib/chatCards";
import { CampaignCards } from "./CampaignRecommendationCard";
import { DonationEvidenceGallery } from "./DonationEvidenceGallery";
import { OpenAidAIIcon } from "./OpenAidAIIcon";
import styles from "./chatbot.module.css";

interface ChatMessageProps {
  message: ChatMessageType;
  isTyping: boolean;
  onFeedback: (messageId: string, feedback: ChatFeedback) => void;
  onRegenerate: (messageId: string) => void;
}

/**
 * Validates hyperlink URLs to prevent XSS (blocks javascript:, data:, vbscript:, etc.).
 */
function isSafeHref(href: string): boolean {
  const trimmed = href.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  if (/^(https?:\/\/|mailto:)/i.test(trimmed)) return true;
  return false;
}

/**
 * Safely renders inline Markdown: `inline code`, **bold**, *italic*, and [label](href) links.
 * Never uses dangerouslySetInnerHTML.
 */
function renderInlineText(text: string, keyPrefix: string): React.ReactNode[] {
  const tokenRegex =
    /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\([^)\s]+\))/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;

    // Inline code
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={key}
          className="px-1.5 py-0.5 rounded-md bg-forest-50 text-forest-800 border border-forest-100 font-mono text-[13.5px] break-words"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    // Bold
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-[#111827]">
          {renderInlineText(part.slice(2, -2), `${key}-b`)}
        </strong>
      );
    }

    // Italic
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={key} className="italic text-[#374151]">
          {renderInlineText(part.slice(1, -1), `${key}-i`)}
        </em>
      );
    }

    // Markdown link [label](href)
    const linkMatch = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      if (!isSafeHref(href)) {
        return <React.Fragment key={key}>{label}</React.Fragment>;
      }
      if (href.startsWith("/")) {
        return (
          <Link
            key={key}
            href={href}
            className="font-medium text-forest-700 underline decoration-forest-300 underline-offset-3 hover:text-forest-900 hover:decoration-forest-600 transition-colors"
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
          className="font-medium text-forest-700 underline decoration-forest-300 underline-offset-3 hover:text-forest-900 hover:decoration-forest-600 transition-colors"
        >
          {label}
        </a>
      );
    }

    // Clean stray unclosed bold markers if any
    const cleaned = part.replace(/\*\*/g, "");
    return <React.Fragment key={key}>{cleaned}</React.Fragment>;
  });
}

function CodeBlock({
  code,
  language,
}: {
  code: string;
  language?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="my-4 overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#F3F6F4]">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#E5E7EB] bg-white/70 text-xs text-brand-muted">
        <span className="font-mono font-medium uppercase tracking-wide">
          {language || "text"}
        </span>
        <button
          type="button"
          onClick={handleCopyCode}
          className="inline-flex items-center gap-1 text-xs font-medium text-brand-muted hover:text-forest-700 transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-forest-600" />
              <span>Đã chép</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Sao chép</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[13.5px] leading-relaxed font-mono text-[#1F2937]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

interface ParsedListItem {
  indent: number;
  ordered: boolean;
  num?: number;
  text: string;
}

function getIndentWidth(rawLine: string): number {
  let count = 0;
  for (const ch of rawLine) {
    if (ch === " ") count += 1;
    else if (ch === "\t") count += 2;
    else break;
  }
  return count;
}

function isListLine(rawLine: string): boolean {
  const trimmed = rawLine.trim();
  return /^([-*+])\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed);
}

/**
 * Clean, lightweight, XSS-safe Markdown renderer supporting:
 * Headings (#-####), paragraphs, bold/italic, inline code, fenced code blocks,
 * ordered/unordered & nested lists, responsive tables, links, and horizontal dividers.
 */
function renderMarkdownContent(content: string): React.ReactNode {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let runningTopOrdered = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block ```lang
    if (trimmed.startsWith("```")) {
      const language = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length && lines[i].trim().startsWith("```")) {
        i++;
      }
      blocks.push(
        <CodeBlock
          key={`code-${i}`}
          language={language}
          code={codeLines.join("\n")}
        />
      );
      continue;
    }

    // Horizontal divider --- / *** / ___
    if (/^([-*_])\1{2,}$/.test(trimmed)) {
      blocks.push(
        <hr key={`hr-${i}`} className="my-5 border-t border-[#E5E7EB]" />
      );
      i++;
      continue;
    }

    // Headings (# to ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2].replace(/\s+#+$/, "");
      if (level <= 2) {
        blocks.push(
          <h3
            key={`h-${i}`}
            className="font-heading text-[18px] sm:text-[19px] font-semibold text-[#111827] leading-snug mt-6 mb-2.5 first:mt-0"
          >
            {renderInlineText(headingText, `h-${i}`)}
          </h3>
        );
      } else {
        blocks.push(
          <h4
            key={`h-${i}`}
            className="font-heading text-[16px] sm:text-[17px] font-semibold text-[#111827] leading-snug mt-5 mb-2 first:mt-0"
          >
            {renderInlineText(headingText, `h-${i}`)}
          </h4>
        );
      }
      i++;
      continue;
    }

    // Markdown table
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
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
          .filter((r) => !/^\|[\s:|-]+\|$/.test(r))
          .map(parseRow);

        blocks.push(
          <div
            key={`tbl-${i}`}
            className="my-4 overflow-x-auto rounded-xl border border-[#E5E7EB] bg-white"
          >
            <table className="w-full text-left text-[13.5px] sm:text-sm border-collapse">
              <thead>
                <tr className="bg-[#F3F7F4] border-b border-[#E5E7EB]">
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
              <tbody className="divide-y divide-[#E5E7EB]/80">
                {bodyRows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className="hover:bg-[#F8FAF9] transition-colors"
                  >
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="px-3.5 py-2.5 text-[#1F2937] align-top leading-relaxed"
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

    // Lists (ordered, unordered, and nested lists with accurate sequential numbering)
    if (isListLine(rawLine)) {
      const items: ParsedListItem[] = [];
      const baseIndent = getIndentWidth(rawLine);

      while (i < lines.length) {
        const curRaw = lines[i];
        const curTrim = curRaw.trim();

        if (!curTrim) {
          // Allow single blank line between list items if next non-empty line continues the list
          let peek = i + 1;
          while (peek < lines.length && !lines[peek].trim()) peek++;
          if (peek < lines.length && isListLine(lines[peek])) {
            i = peek;
            continue;
          }
          break;
        }

        if (!isListLine(curRaw)) break;

        const indent = Math.max(0, getIndentWidth(curRaw) - baseIndent);
        const ordMatch = /^(\d+)\.\s+(.*)$/.exec(curTrim);
        if (ordMatch) {
          const parsedNum = Number(ordMatch[1]);
          let displayNum = parsedNum;
          if (indent === 0) {
            runningTopOrdered =
              parsedNum > runningTopOrdered
                ? parsedNum
                : runningTopOrdered + 1;
            displayNum = runningTopOrdered;
          }
          items.push({
            indent,
            ordered: true,
            num: displayNum,
            text: ordMatch[2],
          });
        } else {
          items.push({
            indent,
            ordered: false,
            text: curTrim.replace(/^[-*+]\s+/, ""),
          });
        }
        i++;
      }

      blocks.push(
        <ul key={`list-${i}`} className="my-3.5 space-y-2">
          {items.map((item, idx) => {
            const nestLevel = Math.min(2, Math.floor(item.indent / 2));
            const indentClass =
              nestLevel === 0 ? "" : nestLevel === 1 ? "pl-6" : "pl-11";

            return (
              <li
                key={idx}
                className={`flex items-start gap-2.5 text-[15px] sm:text-[15.5px] leading-[1.7] text-[#1F2937] ${indentClass}`}
              >
                {item.ordered ? (
                  <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1 rounded-full bg-mint-100 text-forest-800 text-xs font-semibold shrink-0 mt-1">
                    {item.num}
                  </span>
                ) : (
                  <span
                    className={`shrink-0 rounded-full mt-2.5 ${
                      nestLevel === 0
                        ? "w-1.5 h-1.5 bg-forest-600"
                        : "w-1.5 h-1.5 border border-forest-500 bg-transparent"
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span className="min-w-0 flex-1">
                  {renderInlineText(item.text, `li-${i}-${idx}`)}
                </span>
              </li>
            );
          })}
        </ul>
      );
      continue;
    }

    // Regular paragraph (merge consecutive plain lines into one paragraph)
    const paraLines: string[] = [trimmed];
    i++;
    while (i < lines.length) {
      const nextRaw = lines[i];
      const nextTrim = nextRaw.trim();
      if (
        !nextTrim ||
        nextTrim.startsWith("```") ||
        nextTrim.startsWith("#") ||
        /^([-*_])\1{2,}$/.test(nextTrim) ||
        (nextTrim.startsWith("|") && nextTrim.endsWith("|")) ||
        isListLine(nextRaw)
      ) {
        break;
      }
      paraLines.push(nextTrim);
      i++;
    }

    blocks.push(
      <p
        key={`p-${i}`}
        className="text-[15px] sm:text-[15.5px] leading-[1.7] text-[#1F2937] my-3.5 first:mt-0 last:mb-0"
      >
        {renderInlineText(paraLines.join(" "), `p-${i}`)}
      </p>
    );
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

  // User message (preserved)
  if (message.role === "user") {
    return (
      <div
        className={`flex justify-end ${styles.messageEnter}`}
        data-role="user"
      >
        <div className="max-w-[85%] sm:max-w-[74%] flex flex-col items-end">
          <div className="px-4 py-3 rounded-2xl rounded-tr-md bg-mint-100 text-brand-dark text-[15px] leading-relaxed shadow-subtle border border-mint-200/70 break-words whitespace-pre-wrap">
            {message.content}
          </div>
          <span className="mt-1 px-1 text-[11px] text-brand-muted/80">
            {message.createdAt}
          </span>
        </div>
      </div>
    );
  }

  // Assistant Error State (lightweight alert)
  if (message.status === "error") {
    return (
      <div
        className={`flex items-start gap-3.5 ${styles.messageEnter}`}
        data-role="assistant-error"
      >
        <OpenAidAIIcon size="sm" className="mt-0.5 shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="p-4 rounded-xl bg-rose-50/80 border border-rose-200/90 text-rose-900">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-rose-900">
                  Không thể hoàn tất phản hồi
                </p>
                <p className="text-sm text-rose-700 mt-1 leading-relaxed">
                  {message.errorMessage ||
                    "Đã xảy ra gián đoạn tạm thời. Bạn vui lòng thử lại."}
                </p>
                <button
                  type="button"
                  disabled={isTyping}
                  onClick={() => onRegenerate(message.id)}
                  className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-100/70 disabled:opacity-50 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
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

  const repeatedList = hasRepeatedCampaignList(message.content, message.campaigns);

  // Assistant Response — Clean, containerless typography directly on conversation canvas
  return (
    <div
      className={`group flex items-start gap-3.5 ${styles.messageEnter}`}
      data-role="assistant"
    >
      <OpenAidAIIcon size="sm" className="mt-0.5 shrink-0" />

      <div className="flex-1 min-w-0 pt-0.5">
        {!repeatedList && <div className="break-words">{renderMarkdownContent(message.content)}</div>}
        {message.campaigns && message.campaigns.length > 0 && (
          <CampaignCards campaigns={message.campaigns} />
        )}
        {repeatedList && (
          <details className="mt-3 text-xs text-brand-muted">
            <summary className="cursor-pointer">Xem nguyên văn phản hồi đã lưu</summary>
            <div className="mt-2 break-words">{renderMarkdownContent(message.content)}</div>
          </details>
        )}
        {message.donationEvidence && (
          <DonationEvidenceGallery key={message.donationEvidence.trackingId ?? "all"} request={message.donationEvidence} />
        )}

        {/* Minimal Action Toolbar */}
        <div className="mt-3 flex items-center justify-between gap-2">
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
