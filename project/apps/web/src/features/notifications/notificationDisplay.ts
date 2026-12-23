import type { JobNotification } from "../../api";

export type NotificationSeverity =
  | "info"
  | "warning"
  | "danger"
  | "success";
export type NotificationGroupBy = "date" | "severity" | "flat";

export const NOTIFICATION_SEVERITIES: NotificationSeverity[] = [
  "info",
  "warning",
  "danger",
  "success",
];

export function notificationSeverity(
  item: JobNotification,
): NotificationSeverity {
  const type = item.type.toUpperCase();
  const eventKey = item.eventKey?.toLowerCase() || "";
  if (type.includes("COMPLETE") || type.includes("SUCCESS")) return "success";
  if (eventKey.includes("interrupt") || type.includes("CANCEL") || type.includes("WARN"))
    return "warning";
  if (type.includes("FAIL") || type.includes("ERROR")) return "danger";
  return "info";
}

export function severityLabel(
  severity: NotificationSeverity,
  t: (message: string) => string,
): string {
  return t(
    severity === "danger"
      ? "Danger"
      : severity === "warning"
        ? "Warning"
        : severity === "success"
          ? "Success"
          : "Info",
  );
}

export function severityColor(
  severity: NotificationSeverity,
): "blue" | "orange" | "red" | "teal" {
  return severity === "danger"
    ? "red"
    : severity === "warning"
      ? "orange"
      : severity === "success"
        ? "teal"
        : "blue";
}

export function notificationTimeLabel(date: string, locale: string): string {
  const minutes = Math.round((Date.parse(date) - Date.now()) / 60000);
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (Math.abs(minutes) < 60) return formatter.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return formatter.format(hours, "hour");
  return formatter.format(Math.round(hours / 24), "day");
}

export function notificationDateLabel(
  date: string,
  locale: string,
  t: (message: string) => string,
): string {
  const current = new Date();
  current.setHours(0, 0, 0, 0);
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  const difference = Math.round(
    (current.getTime() - value.getTime()) / 86400000,
  );
  return difference === 0
    ? t("Today")
    : difference === 1
      ? t("Yesterday")
      : new Date(date).toLocaleDateString(locale, {
          month: "short",
          day: "numeric",
        });
}

export function groupNotifications(
  items: JobNotification[],
  groupBy: NotificationGroupBy,
  locale: string,
  t: (message: string) => string,
): { key: string; label: string; items: JobNotification[] }[] {
  if (groupBy === "flat") return [{ key: "flat", label: "", items }];
  if (groupBy === "severity") {
    return NOTIFICATION_SEVERITIES.map((severity) => ({
      key: severity,
      label: severityLabel(severity, t),
      items: items.filter((item) => notificationSeverity(item) === severity),
    })).filter((group) => group.items.length);
  }
  const groups = new Map<string, JobNotification[]>();
  for (const item of items) {
    const label = notificationDateLabel(item.createdAt, locale, t);
    groups.set(label, [...(groups.get(label) || []), item]);
  }
  return [...groups.entries()].map(([label, values]) => ({
    key: label,
    label,
    items: values,
  }));
}
