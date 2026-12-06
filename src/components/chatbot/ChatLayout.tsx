"use client";

import React, { useCallback, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useChatbot } from "@/hooks/useChatbot";
import { ChatComposer } from "./ChatComposer";
import { ChatHeader } from "./ChatHeader";
import { ChatMessageList } from "./ChatMessageList";
import { ChatSidebar } from "./ChatSidebar";
import { ChatWelcome } from "./ChatWelcome";
import styles from "./chatbot.module.css";

export function ChatLayout() {
  const { user, isLoading } = useAuth();
  const userId = isLoading ? null : user?.id ?? null;
  const sessionKey = isLoading ? "loading" : userId ? `user:${userId}` : "guest";
  return <ChatSession key={sessionKey} userId={userId} isAuthLoading={isLoading} />;
}

function ChatSession({ userId, isAuthLoading }: { userId: string | null; isAuthLoading: boolean }) {
  const {
    filteredConversations,
    activeConversation,
    activeConversationId,
    searchQuery,
    setSearchQuery,
    isHistoryLoading,
    historyError,
    retryHistory,
    hasMoreHistory,
    isLoadingMore,
    loadMoreHistory,
    isTyping,
    isSwitching,
    detailError,
    canSend,
    createNewChat,
    selectConversation,
    renameConversation,
    deleteConversation,
    sendMessage,
    stopGenerating,
    regenerateMessage,
    setFeedback,
    triggerDemoErrorState,
  } = useChatbot(userId, isAuthLoading);

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const composerInputRef = useRef<HTMLTextAreaElement>(null);

  const handleSelectSuggestedPrompt = useCallback((prompt: string) => {
    setInputValue(prompt);
    requestAnimationFrame(() => {
      const el = composerInputRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(prompt.length, prompt.length);
      }
    });
  }, []);

  const handleSend = useCallback(() => {
    const trimmed = inputValue.trim();
    if (!trimmed || isTyping || !canSend) return;
    setInputValue("");
    sendMessage(trimmed);
  }, [inputValue, isTyping, canSend, sendMessage]);

  const handleNewChat = useCallback(() => {
    createNewChat();
    setInputValue("");
    requestAnimationFrame(() => {
      composerInputRef.current?.focus();
    });
  }, [createNewChat]);

  return (
    <div
      className={`h-[100dvh] w-full overflow-hidden flex bg-main-bg text-brand-dark ${styles.fadeIn}`}
    >
      {/* Left Sidebar (Desktop collapsible / Mobile & Tablet drawer) */}
      <ChatSidebar
        conversations={filteredConversations}
        activeConversationId={activeConversationId}
        searchQuery={searchQuery}
        isLoading={isHistoryLoading}
        error={historyError}
        onRetry={retryHistory}
        hasMore={hasMoreHistory}
        isLoadingMore={isLoadingMore}
        onLoadMore={loadMoreHistory}
        onSearchChange={setSearchQuery}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onNewChat={handleNewChat}
        onSelectConversation={selectConversation}
        onRenameConversation={renameConversation}
        onDeleteConversation={deleteConversation}
      />

      {/* Main Chat Column */}
      <div
        className={`flex-1 min-w-0 h-full flex flex-col relative ${styles.chatCanvasBg}`}
      >
        {/* Fixed Chat Header */}
        <ChatHeader
          isSidebarCollapsed={isSidebarCollapsed}
          onExpandSidebar={() => setIsSidebarCollapsed(false)}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          onNewChat={handleNewChat}
          onTriggerDemoError={triggerDemoErrorState}
          activeTitle={activeConversation?.title}
        />

        {/* Scrollable Welcome OR Active Conversation */}
        {activeConversation ? (
          <ChatMessageList
            conversationId={activeConversation.id}
            messages={activeConversation.messages}
            isTyping={isTyping}
            isSwitching={isSwitching}
            error={detailError}
            onRetry={() => selectConversation(activeConversation.id)}
            onFeedback={setFeedback}
            onRegenerate={regenerateMessage}
          />
        ) : (
          <ChatWelcome onSelectPrompt={handleSelectSuggestedPrompt} />
        )}

        {/* Bottom Chat Composer */}
        <ChatComposer
          value={inputValue}
          onChange={setInputValue}
          onSend={handleSend}
          onStop={stopGenerating}
          isTyping={isTyping}
          sendDisabled={!canSend}
          inputRef={composerInputRef}
        />
      </div>
    </div>
  );
}
