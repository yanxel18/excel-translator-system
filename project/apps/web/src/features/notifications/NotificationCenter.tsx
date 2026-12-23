import { useMemo, useState } from "react";
import {
  ActionIcon,
  Button,
  Group,
  Select,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { CheckCheck, Search, Trash2, X } from "lucide-react";
import type { JobNotification } from "../../api";
import { useLocale } from "../shared/LocaleProvider";
import NotificationPageFeed from "./NotificationPageFeed";
import { notificationText } from "./notificationText";
import { useNotificationFeed } from "./useNotificationFeed";
import {
  NOTIFICATION_SEVERITIES,
  notificationSeverity,
  severityLabel,
  type NotificationGroupBy,
  type NotificationSeverity,
} from "./notificationDisplay";

type SeverityFilter = "all" | NotificationSeverity;

export default function NotificationCenter({
  feed,
  unreadCount,
  selectedId,
  onSelect,
}: {
  feed: ReturnType<typeof useNotificationFeed>;
  unreadCount: number;
  selectedId?: string;
  onSelect: (item: JobNotification) => void;
}) {
  const { t } = useLocale();
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState<SeverityFilter>("all");
  const [groupBy, setGroupBy] = useState<NotificationGroupBy>("severity");
  const severityCounts = useMemo(() => {
    const counts = new Map<NotificationSeverity, number>(
      NOTIFICATION_SEVERITIES.map((value) => [value, 0]),
    );
    for (const item of feed.items) {
      const value = notificationSeverity(item);
      counts.set(value, (counts.get(value) || 0) + 1);
    }
    return counts;
  }, [feed.items]);
  const visibleItems = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return feed.items.filter((item) => {
      if (severity !== "all" && notificationSeverity(item) !== severity)
        return false;
      if (!query) return true;
      const content = notificationText(item, t);
      return [
        content.title,
        content.message,
        item.eventFileName || "",
        item.type,
        severityLabel(notificationSeverity(item), t),
      ].some((value) => value.toLocaleLowerCase().includes(query));
    });
  }, [feed.items, search, severity, t]);
  const visibleUnread = visibleItems.filter((item) => !item.isRead).length;
  const severityOptions = [
    {
      value: "all",
      label: `${t("All types")} (${feed.items.length})`,
    },
    ...NOTIFICATION_SEVERITIES.map((value) => ({
      value,
      label: `${severityLabel(value, t)} (${severityCounts.get(value) || 0})`,
    })),
  ];
  const groupedFeed = (
    <NotificationPageFeed
      {...feed}
      items={visibleItems}
      groupBy={groupBy}
      selectedId={selectedId}
      emptyMessage={
        search.trim() || severity !== "all"
          ? t("No matching notifications.")
          : t("No notifications yet.")
      }
      onLoad={() => {
        void feed.load(feed.cursor ?? undefined);
      }}
      onSelect={onSelect}
      onDelete={(item) => {
        void feed.deleteNotification(item.id);
      }}
    />
  );
  return (
    <Stack gap="md" className="notification-center">
      <div className="notification-toolbar">
        <TextInput
          type="search"
          label={t("Search notifications")}
          placeholder={t("Filter by title or text...")}
          value={search}
          leftSection={<Search size={17} aria-hidden="true" />}
          rightSection={
            search ? (
              <ActionIcon
                variant="subtle"
                color="gray"
                size="sm"
                aria-label={t("Clear search")}
                onClick={() => setSearch("")}
              >
                <X size={15} />
              </ActionIcon>
            ) : null
          }
          onChange={(event) => setSearch(event.currentTarget.value)}
        />
        <Select
          role="combobox"
          label={t("Status filter")}
          aria-label={t("Status filter")}
          comboboxProps={{ withinPortal: false }}
          value={severity}
          allowDeselect={false}
          data={severityOptions}
          onChange={(value) => setSeverity((value as SeverityFilter) || "all")}
        />
        <Select
          role="combobox"
          label={t("Group by")}
          aria-label={t("Group by")}
          comboboxProps={{ withinPortal: false }}
          value={groupBy}
          allowDeselect={false}
          data={[
            { value: "date", label: t("Date") },
            { value: "severity", label: t("Severity") },
            { value: "flat", label: t("Flat") },
          ]}
          onChange={(value) =>
            setGroupBy((value as NotificationGroupBy) || "severity")
          }
        />
      </div>
      <Group
        justify="space-between"
        align="center"
        gap="xs"
        className="notification-center-actions"
      >
        <Group gap={6} className="notification-result-counts" role="status">
          <Text size="sm" fw={700}>
            {visibleItems.length} {t("shown")}
          </Text>
          <span aria-hidden="true">·</span>
          <Text size="sm" c="blue">
            {visibleUnread} {t("unread")}
          </Text>
        </Group>
        <Group gap="xs" wrap="nowrap">
          <Button
            size="xs"
            variant="default"
            color="blue"
            leftSection={<CheckCheck size={15} />}
            loading={feed.markingAll}
            disabled={!unreadCount}
            onClick={() => void feed.markAllRead()}
          >
            {t("Mark all read")}
          </Button>
          <Button
            size="xs"
            variant="subtle"
            color="red"
            leftSection={<Trash2 size={15} />}
            loading={feed.deletingIds.size > 0}
            disabled={!visibleItems.length}
            onClick={() => {
              void feed.deleteNotifications(visibleItems.map((item) => item.id));
            }}
          >
            {t("Delete shown")}
          </Button>
        </Group>
      </Group>
      {groupedFeed}
    </Stack>
  );
}
