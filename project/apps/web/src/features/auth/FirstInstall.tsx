import { useState, type FormEvent } from "react";
import { Alert, Button, Center, Code, Paper, PasswordInput, Stack, Text, TextInput, Title } from "@mantine/core";
import { request } from "../../api/client";

export default function FirstInstall() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      await request("/auth/setup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      window.location.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Setup failed.");
      setBusy(false);
    }
  }
  return (
    <Center mih="100vh" p="md">
      <Paper component="form" onSubmit={submit} withBorder p="xl" maw={520} w="100%">
        <Stack>
          <Title order={1} size="h2">Create your first administrator</Title>
          <Text>The database is ready. Run this command on the installation host to unlock setup.</Text>
          <Code block>docker compose exec translator-api cat /tmp/translator-initial-secret</Code>
          <PasswordInput name="secret" label="Installation secret" required autoComplete="off" />
          <TextInput name="base" label="Base acronym" required maxLength={20} />
          <TextInput name="gid" label="GID" required maxLength={50} />
          <TextInput name="username" label="Administrator username" required maxLength={50} autoComplete="username" />
          <TextInput name="email" label="Email" type="email" required autoComplete="email" />
          <PasswordInput name="password" label="Password (12–128 characters)" required minLength={12} maxLength={128} autoComplete="new-password" />
          {error && <Alert color="red" role="alert">{error}</Alert>}
          <Button type="submit" loading={busy}>Create administrator</Button>
        </Stack>
      </Paper>
    </Center>
  );
}
