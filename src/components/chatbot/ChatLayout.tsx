"use client";

import React, { useCallback, useRef, useState } from "react";
import { useChatbot } from "@/hooks/useChatbot";
import { ChatComposer } from "./ChatComposer";
import { ChatHeader } from "./ChatHeader";
import { ChatMessageList } from "./ChatMessageList";
import { ChatSidebar } from "./ChatSidebar";
import { ChatWelcome } from "./ChatWelcome";
import styles from "./chatbot.module.css";

export function ChatLayout() {
  const {
    filteredConversations,
    activeConversation,
    activeConversationId,
    searchQuery,
    setSearchQuery,
    isTyping,
    isSwitching,
    createNewChat,
    selectConversation,
    renameConversation,
    deleteConversation,
    sendMessage,
    stopGenerating,
    regenerateMessage,
    setFeedback,
    triggerDemoErrorState,
  } = useChatbot();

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
    if (!trimmed || isTyping) return;
    setInputValue("");
    sendMessage(trimmed);
  }, [inputValue, isTyping, sendMessage]);

  const handleNewChat = useCallback(() => {
    createNewChat();
    setInputValue("");
    requestAnimationFrame(() => {
      composerInputRef.current?.focus();
    });
  }, [createNewChat]);

  const hasActiveMessages = Boolean(
    activeConversation && activeConversation.messages.length > 0
  );

  return (
    <div
      className={`h-[100dvh] w-full overflow-hidden flex bg-main-bg text-brand-dark ${styles.fadeIn}`}
    >
      {/* Left Sidebar (Desktop collapsible / Mobile & Tablet drawer) */}
      <ChatSidebar
        conversations={filteredConversations}
        activeConversationId={activeConversationId}
        searchQuery={searchQuery}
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
        {hasActiveMessages && activeConversation ? (
          <ChatMessageList
            conversationId={activeConversation.id}
            messages={activeConversation.messages}
            isTyping={isTyping}
            isSwitching={isSwitching}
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
          inputRef={composerInputRef}
        />
      </div>
    </div>
  );
}
