import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Group,
  NumberInput,
  Paper,
  PasswordInput,
  SimpleGrid,
  Skeleton,
  Stack,
  Switch,
  Tabs,
  Text,
  TextInput,
  Textarea,
} from "@mantine/core";
import { Check, CircleAlert, Mail, RefreshCw, Save, Send } from "lucide-react";
import { management, type EmailSettings } from "./api";
import { useLocale } from "../shared/LocaleProvider";
import "./email-settings.css";

const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
const templateLanguages = [
  { value: "en", label: "English" },
  { value: "ja", label: "Japanese" },
  { value: "zh", label: "Chinese" },
] as const;

function editableValues(value: EmailSettings) {
  return {
    enabled: value.enabled,
    host: value.host,
    port: value.port,
    secure: value.secure,
    username: value.username,
    fromAddress: value.fromAddress,
    fromName: value.fromName,
    templates: value.templates,
  };
}

export default function EmailSettingsPanel({ token }: { token: string }) {
  const { t } = useLocale();
  const translateRef = useRef(t);
  translateRef.current = t;
  const [settings, setSettings] = useState<EmailSettings | null>(null);
  const [savedSettings, setSavedSettings] = useState<EmailSettings | null>(null);
  const [password, setPassword] = useState("");
  const [clearPassword, setClearPassword] = useState(false);
  const [recipient, setRecipient] = useState("");
  const [language, setLanguage] = useState<"en" | "ja" | "zh">("en");
  const [activeTab, setActiveTab] = useState<"email" | "message">("email");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setLoadError(false);
    setError("");
    void management.emailSettings(token, controller.signal)
      .then((value) => {
        if (!active) return;
        setSettings(value);
        setSavedSettings(value);
        setPassword("");
        setClearPassword(false);
      })
      .catch((reason) => {
        if (!active || controller.signal.aborted) return;
        setLoadError(true);
        setError(reason instanceof Error ? reason.message : translateRef.current("Could not load email settings."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [retry, token]);

  const changed = useMemo(() => {
    if (!settings || !savedSettings) return false;
    return JSON.stringify(editableValues(settings)) !== JSON.stringify(editableValues(savedSettings))
      || Boolean(password)
      || clearPassword;
  }, [settings, savedSettings, password, clearPassword]);

  const invalidTemplate = settings
    ? templateLanguages.find(({ value }) => !settings.templates[value].body.includes("{{resetUrl}}"))
    : undefined;
  const validPort = Boolean(settings && Number.isInteger(settings.port) && settings.port >= 1 && settings.port <= 65535);
  const validSender = Boolean(settings && isEmail(settings.fromAddress));
  const validHost = Boolean(settings?.host.trim());
  const validCredentials = Boolean(settings && (!settings.enabled || !settings.username || Boolean(password) || (settings.hasPassword && !clearPassword)));
  const canSave = Boolean(settings && changed && validPort && validSender && validHost && validCredentials && !invalidTemplate && !saving && !loading);
  const hasUnsavedChanges = changed;
  const canTest = Boolean(settings?.enabled && !hasUnsavedChanges && isEmail(recipient) && !testing && !saving);

  const save = async () => {
    if (!settings || !canSave) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await management.updateEmailSettings(token, {
        ...editableValues(settings),
        password: password || undefined,
        clearPassword,
      });
      setSettings(updated);
      setSavedSettings(updated);
      setPassword("");
      setClearPassword(false);
      setNotice(t("Email settings saved."));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t("Could not save email settings."));
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    if (!canTest) return;
    setTesting(true);
    setError("");
    setNotice("");
    try {
      await management.testEmailSettings(token, recipient.trim());
      setNotice(t("Test email sent."));
    } catch (reason) {
      setError(reason instanceof Error ? t(reason.message) : t("Could not send a test email."));
    } finally {
      setTesting(false);
    }
  };

  const update = (change: Partial<EmailSettings>) => {
    setSettings((current) => current ? { ...current, ...change } : current);
    setNotice("");
  };

  if (loading) {
    return (
      <Stack gap="md" role="status" aria-busy="true" aria-label={t("Loading email settings")}>
        <Skeleton height={28} width="35%" />
        <Skeleton height={72} />
        <Skeleton height={220} />
        <Skeleton height={54} />
      </Stack>
    );
  }

  if (loadError || !settings) {
    return (
      <Alert color="red" role="alert" icon={<CircleAlert size={18} aria-hidden="true" />}>
        <Stack gap="sm">
          <Text>{error || t("Could not load email settings.")}</Text>
          <Button
            type="button"
            variant="default"
            leftSection={<RefreshCw size={16} aria-hidden="true" />}
            onClick={() => setRetry((value) => value + 1)}
          >
            {t("Retry loading email settings")}
          </Button>
        </Stack>
      </Alert>
    );
  }

  return (
    <Paper withBorder p="lg" className="settings-panel email-settings">
      <Stack gap="lg">
        <div className="email-settings-heading">
          <Group gap="xs" wrap="nowrap">
            <span className="email-settings-title-icon"><Mail size={20} aria-hidden="true" /></span>
            <Text component="h2" fz="xl" fw={700} m={0}>{t("Email settings")}</Text>
          </Group>
          <Text size="sm" c="dimmed" mt={4}>
            {t("Configure SMTP delivery and localized password reset messages.")}
          </Text>
        </div>

        {error && <Alert color="red" role="alert" icon={<CircleAlert size={18} aria-hidden="true" />}>{error}</Alert>}
        {notice && <Alert color="teal" role="status" icon={<Check size={18} aria-hidden="true" />}>{notice}</Alert>}

        <Tabs value={activeTab} onChange={(value) => value && setActiveTab(value as typeof activeTab)} keepMounted>
          <Tabs.List aria-label={t("Email settings sections")}>
            <Tabs.Tab value="email" leftSection={<Mail size={16} aria-hidden="true" />}>{t("Email settings")}</Tabs.Tab>
            <Tabs.Tab value="message" leftSection={<Send size={16} aria-hidden="true" />}>{t("Password reset message")}</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="email" pt="lg">
        <Stack gap="lg">
        <section aria-labelledby="email-delivery-heading" className="email-settings-section">
          <div className="email-settings-subheading">
            <Text component="h3" fw={650} m={0} id="email-delivery-heading">{t("Password recovery delivery")}</Text>
            <Text size="sm" c="dimmed">{t("Configure the SMTP server used to send password reset links.")}</Text>
          </div>
          <Switch
            label={t("Enable password reset email")}
            description={t("Users with eligible local accounts can request a one-time reset link.")}
            checked={settings.enabled}
            onChange={(event) => update({ enabled: event.currentTarget.checked })}
          />
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md" className="email-settings-fields">
            <TextInput required label={t("SMTP host")} autoComplete="url" value={settings.host} onChange={(event) => update({ host: event.currentTarget.value })} />
            <NumberInput required label={t("SMTP port")} value={settings.port} min={1} max={65535} step={1} allowDecimal={false} allowNegative={false} onChange={(value) => update({ port: typeof value === "number" ? value : 0 })} />
            <TextInput label={t("SMTP username")} autoComplete="username" value={settings.username} onChange={(event) => update({ username: event.currentTarget.value })} />
            <PasswordInput
              label={settings.hasPassword ? t("SMTP password (saved; enter to replace)") : t("SMTP password")}
              description={settings.hasPassword ? t("A saved password is kept unless you replace or remove it.") : undefined}
              value={password}
              onChange={(event) => {
                const value = event.currentTarget.value;
                setPassword(value);
                if (value) setClearPassword(false);
                setNotice("");
              }}
              autoComplete="new-password"
            />
            <TextInput required type="email" label={t("Sender email")} autoComplete="email" value={settings.fromAddress} onChange={(event) => update({ fromAddress: event.currentTarget.value })} />
            <TextInput label={t("Sender name")} value={settings.fromName} onChange={(event) => update({ fromName: event.currentTarget.value })} />
          </SimpleGrid>
          <Stack gap="xs">
            <Checkbox label={t("Use implicit TLS (usually port 465)")} checked={settings.secure} onChange={(event) => update({ secure: event.currentTarget.checked })} />
            {settings.hasPassword && (
              <Checkbox
                label={t("Remove saved SMTP password")}
                checked={clearPassword}
                onChange={(event) => {
                  setClearPassword(event.currentTarget.checked);
                  if (event.currentTarget.checked) setPassword("");
                  setNotice("");
                }}
              />
            )}
          </Stack>
          {settings.enabled && settings.username && !validCredentials && (
            <Text size="sm" c="red" role="status">{t("Enter an SMTP password before enabling email.")}</Text>
          )}
        </section>



        <section aria-labelledby="email-test-heading" className="email-settings-test">
          <div className="email-settings-subheading">
            <Text component="h3" fw={650} m={0} id="email-test-heading">{t("Test email delivery")}</Text>
            <Text size="sm" c="dimmed">{t("Save and enable valid SMTP settings before sending a test message.")}</Text>
          </div>
          <Group align="end" gap="sm" className="email-settings-test-controls">
            <TextInput className="email-settings-recipient" type="email" label={t("Test recipient")} value={recipient} onChange={(event) => setRecipient(event.currentTarget.value)} />
            <Button type="button" variant="default" leftSection={<Send size={16} aria-hidden="true" />} onClick={() => void test()} loading={testing} disabled={!canTest}>
              {t("Send test email")}
            </Button>
          </Group>
        </section>

        <Group justify="flex-end" className="email-settings-actions">
          <Button type="button" leftSection={<Save size={16} aria-hidden="true" />} onClick={() => void save()} loading={saving} disabled={!canSave}>
            {t("Save email settings")}
          </Button>
        </Group>
        </Stack>
          </Tabs.Panel>
          <Tabs.Panel value="message" pt="lg">
        <Stack gap="lg">
        <section aria-labelledby="email-template-heading-copy" className="email-settings-section">
          <div className="email-settings-subheading">
            <Text component="h3" fw={650} m={0} id="email-template-heading-copy">{t("Password reset message")}</Text>
            <Text size="sm" c="dimmed">{t("Customize the subject and message for each supported language.")}</Text>
          </div>
          <Tabs value={language} onChange={(value) => value && setLanguage(value as typeof language)}>
            <Tabs.List aria-label={t("Email template language")}>
              {templateLanguages.map((item) => <Tabs.Tab key={item.value} value={item.value}>{t(item.label)}</Tabs.Tab>)}
            </Tabs.List>
            {templateLanguages.map((item) => (
              <Tabs.Panel key={item.value} value={item.value} pt="md">
                <Stack gap="md">
                  <TextInput label={t("Email subject")} value={settings.templates[item.value].subject} onChange={(event) => {
                    const value = event.currentTarget.value;
                    setSettings((current) => current ? ({ ...current, templates: { ...current.templates, [item.value]: { ...current.templates[item.value], subject: value } } }) : current);
                    setNotice("");
                  }} />
                  <Textarea minRows={5} autosize maxRows={12} label={t("Email message")}
                    description={t("Use {{name}} and {{resetUrl}} placeholders. The reset link expires in 30 minutes.")}
                    error={!settings.templates[item.value].body.includes("{{resetUrl}}") ? t("The message must include the {{resetUrl}} placeholder.") : undefined}
                    value={settings.templates[item.value].body} onChange={(event) => {
                      const value = event.currentTarget.value;
                      setSettings((current) => current ? ({ ...current, templates: { ...current.templates, [item.value]: { ...current.templates[item.value], body: value } } }) : current);
                      setNotice("");
                    }} />
                </Stack>
              </Tabs.Panel>
            ))}
          </Tabs>
        </section>
        <Group justify="flex-end" className="email-settings-actions">
          <Button type="button" leftSection={<Save size={16} aria-hidden="true" />} onClick={() => void save()} loading={saving} disabled={!canSave}>
            {t("Save password reset message")}
          </Button>
        </Group>
        </Stack>
          </Tabs.Panel>
        </Tabs>
      </Stack>
    </Paper>
  );
}
