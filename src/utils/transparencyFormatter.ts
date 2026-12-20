import { getTranslation } from "@/i18n";

export type TimelineTone = "forest" | "amber" | "sky" | "rose" | "slate";

export interface FormattedTransparencyLog {
  title: string;
  description: string;
  statusLabel?: string;
  actorRoleLabel?: string;
  entityTypeLabel?: string;
  tone: TimelineTone;
}

const RAW_CODE_RE = /^[A-Z0-9_]+$/;

function translateIfExists(key: string): string | undefined {
  const translated = getTranslation(key);
  return translated !== key ? translated : undefined;
}

function getActionTone(action: string): TimelineTone {
  const upper = (action || "").toUpperCase();
  if (
    upper.includes("CANCELLED") ||
    upper.includes("REJECTED") ||
    upper.includes("SUSPENDED")
  ) {
    return "rose";
  }
  if (
    upper.includes("PLEDGED") ||
    upper.includes("SUBMITTED") ||
    upper.includes("APPLIED")
  ) {
    return "amber";
  }
  if (
    upper.includes("BATCH") ||
    upper.includes("TRIP")
  ) {
    return "sky";
  }
  if (
    upper.includes("RECEIVED") ||
    upper.includes("APPROVED") ||
    upper.includes("DISTRIBUT") ||
    upper.includes("CHECKED_IN") ||
    upper.includes("CHECKED_OUT") ||
    upper.includes("RECONCILED")
  ) {
    return "forest";
  }
  return "slate";
}

function extractReadableFromJson(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) return undefined;

  try {
    const obj = JSON.parse(trimmed) as Record<string, unknown>;
    if (typeof obj.description === "string" && obj.description.trim() && !RAW_CODE_RE.test(obj.description.trim())) {
      return obj.description.trim();
    }
    if (typeof obj.note === "string" && obj.note.trim()) {
      return obj.note.trim();
    }
    if (typeof obj.reason === "string" && obj.reason.trim()) {
      return `Lý do: ${obj.reason.trim()}`;
    }

    const parts: string[] = [];
    if (typeof obj.trackingId === "string") parts.push(`Mã vận đơn: ${obj.trackingId}`);
    if (typeof obj.batchCode === "string") parts.push(`Lô hàng: ${obj.batchCode}`);
    if (typeof obj.tripCode === "string") parts.push(`Chuyến xe: ${obj.tripCode}`);
    if (obj.quantity !== undefined && obj.quantity !== null) {
      parts.push(`Số lượng: ${obj.quantity}`);
    }
    if (typeof obj.status === "string") {
      const st = translateIfExists(`status.${obj.status}`) || obj.status;
      parts.push(`Trạng thái: ${st}`);
    }
    if (parts.length > 0) return parts.join(" • ");
  } catch {
    return undefined;
  }
  return undefined;
}

export function formatTransparencyLog(log: {
  action?: string;
  description?: string;
  newStatus?: string;
  actorRole?: string;
  entityType?: string;
}): FormattedTransparencyLog {
  const actionCode = (log.action || "").trim();
  const title =
    translateIfExists(`transparencyActions.${actionCode}.title`) ||
    (RAW_CODE_RE.test(actionCode)
      ? actionCode
          .toLowerCase()
          .replace(/_/g, " ")
          .replace(/^\w/, (c) => c.toUpperCase())
      : actionCode || "Cập nhật hệ thống");

  const defaultDesc =
    translateIfExists(`transparencyActions.${actionCode}.desc`) ||
    "Hệ thống đã ghi nhận cập nhật vào nhật ký minh bạch.";

  const rawDesc = (log.description || "").trim();
  let description = defaultDesc;

  if (rawDesc && rawDesc !== actionCode && !RAW_CODE_RE.test(rawDesc)) {
    const parsedJson = extractReadableFromJson(rawDesc);
    if (rawDesc.startsWith("{") && rawDesc.endsWith("}")) {
      description = parsedJson || defaultDesc;
    } else {
      description = rawDesc;
    }
  }

  const statusLabel = log.newStatus
    ? translateIfExists(`status.${log.newStatus}`) || log.newStatus
    : undefined;

  const actorRoleLabel = log.actorRole
    ? translateIfExists(`roles.${log.actorRole}`) || log.actorRole
    : undefined;

  const entityTypeLabel = log.entityType
    ? translateIfExists(`entityTypes.${log.entityType}`) || log.entityType
    : undefined;

  return {
    title,
    description,
    statusLabel,
    actorRoleLabel,
    entityTypeLabel,
    tone: getActionTone(actionCode),
  };
}
