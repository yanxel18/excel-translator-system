import { Group, Stack, Text } from "@mantine/core";
import type { Job } from "../../api";
import { useLocale } from "../shared/LocaleProvider";
import WorkbookIcon from "../shared/WorkbookIcon";

export default function WorkbookPreviewTitle({ job }: { job: Job }) {
  const { t, locale } = useLocale();
  const extension = job.fileName.match(/\.([^.]+)$/)?.[1]?.toUpperCase() ?? t("Unknown");
  const translatedAt = job.completedAt ?? job.createdAt;
  const formattedDate = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(translatedAt));

  return (
    <Group gap="sm" wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
      <WorkbookIcon size={28} />
      <Stack gap={2} style={{ minWidth: 0 }}>
        <Text size="sm" fw={600} truncate title={job.fileName}>
          {job.fileName}
        </Text>
        <Group gap="xs" wrap="wrap">
          <Text size="xs" c="dimmed">
            {t("Translated by")}: {t("You")}
          </Text>
          <Text size="xs" c="dimmed">
            {t("File size")}: {(job.fileSize / 1024 / 1024).toFixed(2)} MB
          </Text>
          <Text size="xs" c="dimmed">
            {t("Translation date")}: {formattedDate}
          </Text>
          <Text size="xs" c="dimmed">
            {t("File type")}: {extension}
          </Text>
        </Group>
      </Stack>
    </Group>
  );
}
