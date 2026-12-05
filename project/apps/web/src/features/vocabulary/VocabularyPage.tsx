import { useCallback, useEffect, useState } from "react";
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Center,
  Divider,
  Group,
  Modal,
  Paper,
  Select,
  Skeleton,
  Stack,
  Table,
  Text,
  Textarea,
  TextInput,
  ThemeIcon,
  Tooltip,
} from "@mantine/core";
import {
  ArrowRight,
  BookOpen,
  Languages,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import ApiService, {
  Language,
  VocabularyEntry,
  VocabularyGroup,
} from "../../api";
import { LANGUAGE_OPTIONS, languageName } from "../shared/language-options";
import { useLocale } from "../shared/LocaleProvider";
import "./VocabularyPage.css";

export default function VocabularyPage({ token, canEdit = true, canCreate = canEdit }: { token: string; canEdit?: boolean; canCreate?: boolean }) {
  const { t } = useLocale();
  const [groups, setGroups] = useState<VocabularyGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [groupSearch, setGroupSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pendingRemoval, setPendingRemoval] = useState<{
    message: string;
    remove: () => Promise<void>;
  } | null>(null);
  const [groupDraft, setGroupDraft] = useState<{
    id?: string;
    name: string;
    description: string;
    sourceLanguage: Language;
    targetLanguage: Language;
  } | null>(null);
  const [entryDraft, setEntryDraft] = useState<{
    groupId: string;
    entry?: VocabularyEntry;
    source: string;
    target: string;
  } | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const nextGroups = await ApiService.getVocabularyGroups(token);
      setGroups(nextGroups);
      setSelectedGroupId((current) =>
        nextGroups.some((group) => group.id === current)
          ? current
          : (nextGroups[0]?.id ?? null),
      );
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not load vocabulary.",
      );
    } finally {
      setLoading(false);
    }
  }, [token]);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const selectedGroup =
    groups.find((group) => group.id === selectedGroupId) ?? groups[0] ?? null;
  const visibleGroups = selectedGroup ? [selectedGroup] : [];

  const saveGroup = async () => {
    if (!groupDraft) return;
    setBusy(true);
    setError("");
    try {
      const details = {
        name: groupDraft.name.trim(),
        description: groupDraft.description.trim() || null,
        sourceLanguage: groupDraft.sourceLanguage,
        targetLanguage: groupDraft.targetLanguage,
      };
      if (groupDraft.id)
        await ApiService.updateVocabularyGroup(groupDraft.id, details, token);
      else {
        const createdGroup = await ApiService.createVocabularyGroup(details, token);
        setSelectedGroupId(createdGroup.id);
      }
      setGroupDraft(null);
      await refresh();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not save vocabulary group.",
      );
    } finally {
      setBusy(false);
    }
  };

  const removeGroup = async (group: VocabularyGroup) => {
    setPendingRemoval({
      message: `${t("Delete")} “${group.name}” (${group.entries.length})?`,
      remove: async () => {
        setBusy(true);
        setError("");
        try {
          await ApiService.deleteVocabularyGroup(group.id, token);
          setPendingRemoval(null);
          await refresh();
        } catch (reason) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Could not delete vocabulary group.",
          );
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const saveEntry = async () => {
    if (!entryDraft) return;
    setBusy(true);
    setError("");
    try {
      const term = {
        source: entryDraft.source.trim(),
        target: entryDraft.target.trim(),
      };
      if (entryDraft.entry)
        await ApiService.updateVocabularyEntry(
          entryDraft.groupId,
          entryDraft.entry.id,
          term,
          token,
        );
      else
        await ApiService.createVocabularyEntry(entryDraft.groupId, term, token);
      setEntryDraft(null);
      await refresh();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not save vocabulary term.",
      );
    } finally {
      setBusy(false);
    }
  };

  const removeEntry = async (
    group: VocabularyGroup,
    entry: VocabularyEntry,
  ) => {
    setPendingRemoval({
      message: `${t("Delete")} “${entry.source} → ${entry.target}”?`,
      remove: async () => {
        setBusy(true);
        setError("");
        try {
          await ApiService.deleteVocabularyEntry(group.id, entry.id, token);
          setPendingRemoval(null);
          await refresh();
        } catch (reason) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Could not delete vocabulary term.",
          );
        } finally {
          setBusy(false);
        }
      },
    });
  };

  return (
    <Stack gap="lg" className="vocabulary-page">
      <Group justify="space-between" align="end" className="vocabulary-heading">
        <Box>
          <Group gap="xs" wrap="nowrap" align="center">
            <span className="vocabulary-title-icon"><Languages size={20} aria-hidden="true" /></span>
            <Text component="h2" fz="xl" fw={700} m={0}>
              {t("Vocabulary")}
            </Text>
          </Group>
          <Text c="dimmed" mt={4}>
            {t(
              "Keep product names and specialist terms consistent in translation.",
            )}
          </Text>
        </Box>
        {canCreate && <Button
          leftSection={<Plus size={16} />}
          onClick={() =>
            setGroupDraft({
              name: "",
              description: "",
              sourceLanguage: "JAPANESE",
              targetLanguage: "ENGLISH",
            })
          }
        >
          {t("New group")}
        </Button>}
      </Group>
      {error && (
        <Paper withBorder radius="md" p="sm" bg="red.0">
          <Text c="red" size="sm" role="alert">
            {error}
          </Text>
        </Paper>
      )}
      {loading ? (
        <Stack gap="sm" role="status" aria-busy="true">
          <Text size="sm" c="dimmed">
            {t("Loading vocabulary groups…")}
          </Text>
          {[1, 2].map((item) => (
            <Paper key={item} withBorder p="md">
              <Skeleton height={18} width="45%" />
              <Skeleton height={12} mt="sm" width="75%" />
            </Paper>
          ))}
        </Stack>
      ) : groups.length ? (
        <Stack gap="md" className="vocabulary-groups">
          <Select
            label={t("Vocabulary group")}
            placeholder={t("Search or select a group")}
            data={groups.map((group) => ({
              value: group.id,
              label: group.name,
            }))}
            value={selectedGroup?.id ?? null}
            onChange={setSelectedGroupId}
            searchValue={groupSearch}
            onSearchChange={setGroupSearch}
            onOptionSubmit={(id) =>
              setGroupSearch(groups.find((group) => group.id === id)?.name ?? "")
            }
            onDropdownClose={() => setGroupSearch(selectedGroup?.name ?? "")}
            allowDeselect={false}
            searchable
            nothingFoundMessage={t("No matching vocabulary groups")}
            className="vocabulary-group-selector"
          />
          {visibleGroups.map((group) => (
            <Paper
              key={group.id}
              withBorder
              radius="md"
              p="md"
              className="vocabulary-group"
            >
              <Stack gap="sm">
                <Group
                  justify="space-between"
                  align="center"
                  className="vocabulary-group-header"
                >
                  <Group
                    gap="sm"
                    wrap="nowrap"
                    className="vocabulary-group-identity"
                  >
                    <ThemeIcon
                      size={38}
                      radius="md"
                      variant="light"
                      color="blue"
                    >
                      <Languages size={19} />
                    </ThemeIcon>
                    <Box style={{ minWidth: 0, flex: 1 }}>
                      <Group gap={4} wrap="nowrap">
                        <Text fw={650} truncate style={{ minWidth: 0, flex: "0 1 auto" }}>
                          {group.name}
                        </Text>
                        {(group.canEdit ?? canEdit) && <Tooltip label={t("Edit group")}>
                          <ActionIcon
                            variant="subtle"
                            aria-label={t("Edit group")}
                            disabled={busy}
                            onClick={() =>
                              setGroupDraft({
                                id: group.id,
                                name: group.name,
                                description: group.description ?? "",
                                sourceLanguage: group.sourceLanguage,
                                targetLanguage: group.targetLanguage,
                              })
                            }
                          >
                            <Pencil size={16} aria-hidden="true" />
                          </ActionIcon>
                        </Tooltip>}
                      </Group>
                      <Group
                        gap={6}
                        mt={4}
                        wrap="nowrap"
                        className="vocabulary-language-pair"
                      >
                        <Text size="xs" c="dimmed">
                          {languageName(group.sourceLanguage)}
                        </Text>
                        <ArrowRight size={13} />
                        <Text size="xs" c="dimmed">
                          {languageName(group.targetLanguage)}
                        </Text>
                        <Badge variant="light" color="blue" size="xs">
                          {group.entries.length} {t("terms")}
                        </Badge>
                      </Group>
                    </Box>
                  </Group>
                  {(group.canEdit ?? canEdit) && <Group gap={4} wrap="nowrap" className="vocabulary-group-actions">
                    <Tooltip label={t("Add term")}>
                      <ActionIcon
                        variant="light"
                        aria-label={t("Add term")}
                        disabled={busy}
                        onClick={() =>
                          setEntryDraft({ groupId: group.id, source: "", target: "" })
                        }
                      >
                        <Plus size={16} aria-hidden="true" />
                      </ActionIcon>
                    </Tooltip>
                    <Tooltip label={t("Delete")}>
                      <ActionIcon
                        color="red"
                        variant="subtle"
                        aria-label={t("Delete")}
                        disabled={busy}
                        onClick={() => void removeGroup(group)}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </ActionIcon>
                    </Tooltip>
                  </Group>}
                </Group>
                {group.description && (
                  <Text size="sm" c="dimmed" className="vocabulary-description">
                    {group.description}
                  </Text>
                )}
                <Divider />
                {group.entries.length ? (
                  <div
                    className="vocabulary-terms"
                    role="region"
                    aria-label={`${t("Vocabulary")}: ${group.name}`}
                    tabIndex={0}
                  >
                    <Table
                      className="vocabulary-term-table"
                      verticalSpacing="xs"
                      horizontalSpacing="sm"
                    >
                      <Table.Thead>
                        <Table.Tr>
                          <Table.Th>{t("Source word")}</Table.Th>
                          <Table.Th>{t("Equivalent word")}</Table.Th>
                          <Table.Th>
                            <span className="vocabulary-actions-heading">
                              {t("Actions")}
                            </span>
                          </Table.Th>
                        </Table.Tr>
                      </Table.Thead>
                      <Table.Tbody>
                        {group.entries.map((entry) => (
                          <Table.Tr key={entry.id} className="vocabulary-entry">
                            <Table.Td>
                              <Badge
                                variant="light"
                                color="gray"
                                size="lg"
                                className="vocabulary-word-badge"
                              >
                                {entry.source}
                              </Badge>
                            </Table.Td>
                            <Table.Td>
                              <Badge
                                variant="light"
                                color="blue"
                                size="lg"
                                className="vocabulary-word-badge"
                              >
                                {entry.target}
                              </Badge>
                            </Table.Td>
                            <Table.Td>
                              {(group.canEdit ?? canEdit) && <Group gap={4} wrap="nowrap" justify="flex-end">
                                <Button
                                  size="xs"
                                  variant="subtle"
                                  disabled={busy}
                                  onClick={() =>
                                    setEntryDraft({
                                      groupId: group.id,
                                      entry,
                                      source: entry.source,
                                      target: entry.target,
                                    })
                                  }
                                >
                                  {t("Edit")}
                                </Button>
                                <Button
                                  size="xs"
                                  variant="subtle"
                                  color="red"
                                  disabled={busy}
                                  onClick={() => void removeEntry(group, entry)}
                                >
                                  {t("Remove")}
                                </Button>
                              </Group>}
                            </Table.Td>
                          </Table.Tr>
                        ))}
                      </Table.Tbody>
                    </Table>
                  </div>
                ) : (
                  <Text size="sm" c="dimmed">
                    {t("No protected terms yet.")}
                  </Text>
                )}
              </Stack>
            </Paper>
          ))}
        </Stack>
      ) : (
        <Paper withBorder radius="md" p="xl">
          <Center>
            <Stack align="center" gap="xs">
              <ThemeIcon size={46} variant="light" color="gray">
                <BookOpen size={23} />
              </ThemeIcon>
              <Text fw={600}>{t("No vocabulary groups")}</Text>
              <Text c="dimmed" size="sm" ta="center">
                {t(
                  "Create a language pair group, then add terms to protect them during translation.",
                )}
              </Text>
              {canCreate && <Button
                onClick={() =>
                  setGroupDraft({
                    name: "",
                    description: "",
                    sourceLanguage: "JAPANESE",
                    targetLanguage: "ENGLISH",
                  })
                }
              >
                {t("Create vocabulary group")}
              </Button>}
            </Stack>
          </Center>
        </Paper>
      )}

      <Modal
        opened={Boolean(groupDraft)}
        onClose={() => setGroupDraft(null)}
        title={
          groupDraft?.id
            ? t("Edit vocabulary group")
            : t("New vocabulary group")
        }
        centered
      >
        {groupDraft && (
          <Stack gap="md">
            <TextInput
              label={t("Group name")}
              value={groupDraft.name}
              maxLength={100}
              onChange={(event) =>
                setGroupDraft({
                  ...groupDraft,
                  name: event.currentTarget.value,
                })
              }
              required
            />
            <Textarea
              label={t("Description")}
              value={groupDraft.description}
              maxLength={1000}
              autosize
              minRows={2}
              maxRows={4}
              onChange={(event) =>
                setGroupDraft({
                  ...groupDraft,
                  description: event.currentTarget.value,
                })
              }
            />
            <Select
              label={t("Source language")}
              data={LANGUAGE_OPTIONS}
              value={groupDraft.sourceLanguage}
              onChange={(value) =>
                value &&
                setGroupDraft({
                  ...groupDraft,
                  sourceLanguage: value as Language,
                })
              }
            />
            <Select
              label={t("Target language")}
              data={LANGUAGE_OPTIONS}
              value={groupDraft.targetLanguage}
              onChange={(value) =>
                value &&
                setGroupDraft({
                  ...groupDraft,
                  targetLanguage: value as Language,
                })
              }
            />
            {groupDraft.sourceLanguage === groupDraft.targetLanguage && (
              <Text c="red" size="sm" role="alert">
                {t("Choose two different languages.")}
              </Text>
            )}
            <Group justify="flex-end" className="dialog-actions">
              <Button variant="default" leftSection={<X size={16} aria-hidden="true" />} onClick={() => setGroupDraft(null)}>
                {t("Cancel")}
              </Button>
              <Button
                leftSection={<Save size={16} aria-hidden="true" />}
                onClick={() => void saveGroup()}
                loading={busy}
                disabled={
                  !groupDraft.name.trim() ||
                  groupDraft.sourceLanguage === groupDraft.targetLanguage
                }
              >
                {t("Save group")}
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
      <Modal
        opened={Boolean(entryDraft)}
        onClose={() => setEntryDraft(null)}
        title={
          entryDraft?.entry ? t("Edit protected term") : t("Add protected term")
        }
        centered
      >
        {entryDraft && (
          <Stack gap="md">
            <TextInput
              label={t("Source term")}
              value={entryDraft.source}
              maxLength={200}
              onChange={(event) =>
                setEntryDraft({
                  ...entryDraft,
                  source: event.currentTarget.value,
                })
              }
              required
            />
            <TextInput
              label={t("Translation")}
              value={entryDraft.target}
              maxLength={200}
              onChange={(event) =>
                setEntryDraft({
                  ...entryDraft,
                  target: event.currentTarget.value,
                })
              }
              required
            />
            <Group justify="flex-end" className="dialog-actions">
              <Button variant="default" leftSection={<X size={16} aria-hidden="true" />} onClick={() => setEntryDraft(null)}>
                {t("Cancel")}
              </Button>
              <Button
                leftSection={entryDraft.entry ? <Save size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
                onClick={() => void saveEntry()}
                loading={busy}
                disabled={
                  !entryDraft.source.trim() || !entryDraft.target.trim()
                }
              >
                {entryDraft.entry ? t("Save term") : t("Add term")}
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
      <Modal
        opened={Boolean(pendingRemoval)}
        onClose={() => setPendingRemoval(null)}
        title={t("Confirm deletion")}
        centered
      >
        <Stack>
          <Text size="sm">{pendingRemoval?.message}</Text>
          <Group justify="flex-end" className="dialog-actions">
            <Button variant="default" leftSection={<X size={16} aria-hidden="true" />} onClick={() => setPendingRemoval(null)}>
              {t("Cancel")}
            </Button>
            <Button
              leftSection={<Trash2 size={16} aria-hidden="true" />}
              color="red"
              loading={busy}
              onClick={() => void pendingRemoval?.remove()}
            >
              {t("Delete")}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
