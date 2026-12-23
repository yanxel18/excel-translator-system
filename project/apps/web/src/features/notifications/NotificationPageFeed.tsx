import { useEffect, useRef } from "react";
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Group,
  Loader,
  Stack,
  Text,
  Tooltip,
  UnstyledButton,
} from "@mantine/core";
import { Trash2 } from "lucide-react";
import type { JobNotification } from "../../api";
import NotificationIcon from "./NotificationIcon";
import { useLocale } from "../shared/LocaleProvider";
import { notificationText } from "./notificationText";
import {
  groupNotifications,
  notificationSeverity,
  notificationTimeLabel,
  severityColor,
  severityLabel,
  type NotificationGroupBy,
} from "./notificationDisplay";
import "./notifications.css";

export default function NotificationPageFeed({
  items,
  cursor,
  loading,
  error,
  onLoad,
  onSelect,
  selectedId,
  emptyMessage,
  loadOnScroll = true,
  showLoadOlder = true,
  groupBy = "date",
  onDelete,
  deletingIds = new Set<string>(),
}: {
  items: JobNotification[];
  cursor: string | null;
  loading: boolean;
  error: string;
  onLoad: () => void;
  onSelect: (item: JobNotification) => void;
  selectedId?: string;
  emptyMessage?: string;
  loadOnScroll?: boolean;
  showLoadOlder?: boolean;
  groupBy?: NotificationGroupBy;
  onDelete?: (item: JobNotification) => void;
  deletingIds?: Set<string>;
}) {
  const { t, locale } = useLocale();
  const sentinel = useRef<HTMLDivElement>(null);
  const selected = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const element = sentinel.current;
    if (!loadOnScroll || !element || !cursor || loading || error) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) onLoad();
      },
      { rootMargin: "80px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [cursor, loading, error, onLoad, loadOnScroll]);
  const found = items.some((item) => item.id === selectedId);
  useEffect(() => {
    if (found) {
      selected.current?.scrollIntoView({ block: "center", behavior: "auto" });
      selected.current?.focus({ preventScroll: true });
    }
  }, [found, selectedId]);
  const groups = groupNotifications(items, groupBy, locale, t);
  return (
    <Stack gap="sm" className="notification-feed notification-page-feed">
      {groups.map((group, groupIndex) => (
        <Box key={group.key} className="notification-group">
          {group.label && (
            <Group
              justify="space-between"
              align="center"
              gap="xs"
              className="notification-group-heading"
              mt={groupIndex ? "sm" : 0}
            >
              <Text component="h3" size="sm" fw={700}>
                {group.label}
              </Text>
              <Badge size="xs" variant="light" className="notification-group-count">
                {group.items.length}
              </Badge>
            </Group>
          )}
          <Stack gap="xs" className="notification-group-items">
            {group.items.map((item) => {
              const content = notificationText(item, t);
              const severity = notificationSeverity(item);
              return (
                <article
                  key={item.id}
                  className={`notification-card${!item.isRead ? " notification-unread" : ""}${item.id === selectedId ? " notification-card-is-selected" : ""}`}
                >
                  <UnstyledButton
                    ref={item.id === selectedId ? selected : undefined}
                    className={`notification-card-main${item.id === selectedId ? " notification-selected" : ""}`}
                    onClick={() => onSelect(item)}
                    aria-current={item.id === selectedId ? "true" : undefined}
                  >
                    <NotificationIcon item={item} />
                    <Box className="notification-card-content">
                      <div className="notification-card-heading">
                        <Group gap={6} wrap="nowrap" className="notification-card-title-row">
                          <Text
                            size="sm"
                            fw={650}
                            className="notification-title"
                            title={content.title}
                          >
                            {content.title}
                          </Text>
                          <Badge
                            size="xs"
                            variant="light"
                            color={severityColor(severity)}
                            className="notification-type-badge"
                          >
                            {severityLabel(severity, t)}
                          </Badge>
                        </Group>
                        <Text size="xs" c="dimmed" className="notification-time">
                          {notificationTimeLabel(item.createdAt, locale)}
                        </Text>
                      </div>
                      <Text
                        size="xs"
                        c="dimmed"
                        mt={4}
                        className="notification-message"
                      >
                        {content.message}
                      </Text>
                    </Box>
                  </UnstyledButton>
                  <div className="notification-card-actions">
                    {!item.isRead && (
                      <span className="notification-unread-dot">
                        <span className="notification-sr-only">{t("Unread")}</span>
                      </span>
                    )}
                    {onDelete && (
                      <Tooltip label={t("Delete notification")}>
                        <ActionIcon
                          variant="subtle"
                          color="gray"
                          size="sm"
                          className="notification-delete"
                          aria-label={`${t("Delete notification")}: ${content.title}`}
                          loading={deletingIds.has(item.id)}
                          onClick={() => onDelete(item)}
                        >
                          <Trash2 size={16} />
                        </ActionIcon>
                      </Tooltip>
                    )}
                  </div>
                </article>
              );
            })}
          </Stack>
        </Box>
      ))}
      {!items.length && !loading && !error && (
        <Text size="sm" c="dimmed" py="xl" ta="center" role="status">
          {emptyMessage ?? t("No notifications yet.")}
        </Text>
      )}
      {error && (
        <Group>
          <Text c="red" size="sm" role="alert">
            {error}
          </Text>
          <Button variant="subtle" size="xs" onClick={onLoad}>
            {t("Retry")}
          </Button>
        </Group>
      )}
      {loadOnScroll && <div ref={sentinel} aria-hidden="true" />}
      {loading && (
        <Group
          justify="center"
          py="sm"
          role="status"
          aria-label={t("Loading notifications")}
        >
          <Loader size="sm" />
        </Group>
      )}
      {showLoadOlder && cursor && !loading && (
        <Button variant="subtle" size="xs" onClick={onLoad}>
          {t("Load older notifications")}
        </Button>
      )}
    </Stack>
  );
}
