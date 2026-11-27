"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FloatingButtonPosition, SnapEdge } from "@/types/chatbot";

const STORAGE_KEY = "openaid_floating_chat_position_v1";
const DRAG_THRESHOLD_PX = 6;
const SNAP_DURATION_MS = 320;

interface ViewportBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  size: number;
}

function getButtonSize(viewportWidth: number): number {
  return viewportWidth < 768 ? 54 : 60;
}

function getViewportBounds(): ViewportBounds {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const size = getButtonSize(vw);
  const edgeMargin = vw < 768 ? 16 : 24;
  // Keep clear of sticky OpenAid header (~72px) and bottom safe area
  const topSafe = vw < 768 ? 80 : 88;
  const bottomSafe = 24;

  const minX = edgeMargin;
  const maxX = Math.max(minX, vw - size - edgeMargin);
  const minY = topSafe;
  const maxY = Math.max(minY, vh - size - bottomSafe);

  return { minX, maxX, minY, maxY, size };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function snapToNearestEdge(
  x: number,
  y: number,
  bounds: ViewportBounds
): FloatingButtonPosition {
  const clampedX = clamp(x, bounds.minX, bounds.maxX);
  const clampedY = clamp(y, bounds.minY, bounds.maxY);

  const distances: { edge: SnapEdge; dist: number }[] = [
    { edge: "left", dist: clampedX - bounds.minX },
    { edge: "right", dist: bounds.maxX - clampedX },
    { edge: "top", dist: clampedY - bounds.minY },
    { edge: "bottom", dist: bounds.maxY - clampedY },
  ];

  distances.sort((a, b) => a.dist - b.dist);
  const nearest = distances[0].edge;

  switch (nearest) {
    case "left":
      return { x: bounds.minX, y: clampedY, edge: "left" };
    case "right":
      return { x: bounds.maxX, y: clampedY, edge: "right" };
    case "top":
      return { x: clampedX, y: bounds.minY, edge: "top" };
    case "bottom":
      return { x: clampedX, y: bounds.maxY, edge: "bottom" };
  }
}

function pinToEdge(
  pos: FloatingButtonPosition,
  bounds: ViewportBounds
): FloatingButtonPosition {
  const clampedX = clamp(pos.x, bounds.minX, bounds.maxX);
  const clampedY = clamp(pos.y, bounds.minY, bounds.maxY);

  switch (pos.edge) {
    case "left":
      return { x: bounds.minX, y: clampedY, edge: "left" };
    case "right":
      return { x: bounds.maxX, y: clampedY, edge: "right" };
    case "top":
      return { x: clampedX, y: bounds.minY, edge: "top" };
    case "bottom":
      return { x: clampedX, y: bounds.maxY, edge: "bottom" };
  }
}

function readStoredPosition(): FloatingButtonPosition | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FloatingButtonPosition>;
    if (
      typeof parsed.x === "number" &&
      typeof parsed.y === "number" &&
      (parsed.edge === "left" ||
        parsed.edge === "right" ||
        parsed.edge === "top" ||
        parsed.edge === "bottom")
    ) {
      return { x: parsed.x, y: parsed.y, edge: parsed.edge };
    }
    return null;
  } catch {
    return null;
  }
}

function saveStoredPosition(pos: FloatingButtonPosition): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pos));
  } catch {
    // Ignore storage errors (private mode / quota)
  }
}

interface UseFloatingChatButtonOptions {
  onActivate: () => void;
}

export function useFloatingChatButton({
  onActivate,
}: UseFloatingChatButtonOptions) {
  const [isMounted, setIsMounted] = useState(false);
  const [buttonSize, setButtonSize] = useState(60);
  const [position, setPosition] = useState<FloatingButtonPosition>({
    x: 0,
    y: 0,
    edge: "right",
  });
  const [isDragging, setIsDragging] = useState(false);
  const [isSnapping, setIsSnapping] = useState(false);

  const positionRef = useRef(position);
  useEffect(() => {
    positionRef.current = position;
  }, [position]);

  const pointerStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startClientX: number;
    startClientY: number;
    startPosX: number;
    startPosY: number;
    movedBeyondThreshold: boolean;
  }>({
    active: false,
    pointerId: null,
    startClientX: 0,
    startClientY: 0,
    startPosX: 0,
    startPosY: 0,
    movedBeyondThreshold: false,
  });

  const snapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Initialize from localStorage or default bottom-right on client mount
  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      const bounds = getViewportBounds();
      setButtonSize(bounds.size);

      const stored = readStoredPosition();
      const initial: FloatingButtonPosition = stored
        ? pinToEdge(stored, bounds)
        : { x: bounds.maxX, y: bounds.maxY, edge: "right" };

      positionRef.current = initial;
      setPosition(initial);
      setIsMounted(true);
    });

    const handleResize = () => {
      const nextBounds = getViewportBounds();
      setButtonSize(nextBounds.size);
      setPosition((prev) => {
        const adjusted = pinToEdge(prev, nextBounds);
        positionRef.current = adjusted;
        saveStoredPosition(adjusted);
        return adjusted;
      });
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("orientationchange", handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("orientationchange", handleResize);
      if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
    };
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      // Only handle primary button for mouse
      if (e.pointerType === "mouse" && e.button !== 0) return;

      if (snapTimerRef.current) {
        clearTimeout(snapTimerRef.current);
        snapTimerRef.current = null;
      }
      setIsSnapping(false);

      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unavailable
      }

      pointerStateRef.current = {
        active: true,
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPosX: positionRef.current.x,
        startPosY: positionRef.current.y,
        movedBeyondThreshold: false,
      };
    },
    []
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      const state = pointerStateRef.current;
      if (!state.active || state.pointerId !== e.pointerId) return;

      const dx = e.clientX - state.startClientX;
      const dy = e.clientY - state.startClientY;

      if (!state.movedBeyondThreshold) {
        if (Math.hypot(dx, dy) <= DRAG_THRESHOLD_PX) return;
        state.movedBeyondThreshold = true;
        setIsDragging(true);
      }

      const bounds = getViewportBounds();
      const nextX = clamp(state.startPosX + dx, bounds.minX, bounds.maxX);
      const nextY = clamp(state.startPosY + dy, bounds.minY, bounds.maxY);

      setPosition((prev) => ({ ...prev, x: nextX, y: nextY }));
    },
    []
  );

  const finishPointerInteraction = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>, cancelled: boolean) => {
      const state = pointerStateRef.current;
      if (!state.active || state.pointerId !== e.pointerId) return;

      const wasDragging = state.movedBeyondThreshold;
      state.active = false;
      state.pointerId = null;
      state.movedBeyondThreshold = false;

      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }

      if (wasDragging) {
        setIsDragging(false);
        const bounds = getViewportBounds();
        const snapped = snapToNearestEdge(
          positionRef.current.x,
          positionRef.current.y,
          bounds
        );
        setIsSnapping(true);
        setPosition(snapped);
        saveStoredPosition(snapped);

        if (snapTimerRef.current) clearTimeout(snapTimerRef.current);
        snapTimerRef.current = setTimeout(() => {
          setIsSnapping(false);
          snapTimerRef.current = null;
        }, SNAP_DURATION_MS);
      } else if (!cancelled) {
        onActivate();
      }
    },
    [onActivate]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      finishPointerInteraction(e, false);
    },
    [finishPointerInteraction]
  );

  const handlePointerCancel = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      finishPointerInteraction(e, true);
    },
    [finishPointerInteraction]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onActivate();
      }
    },
    [onActivate]
  );

  return {
    isMounted,
    buttonSize,
    position,
    isDragging,
    isSnapping,
    handlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerCancel,
      onKeyDown: handleKeyDown,
    },
  };
}
