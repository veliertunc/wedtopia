import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

type AuthResult = Promise<{ error?: { message?: string } | null }>;
export interface WeddingAuthActions {
  signIn: (input: { email: string; password: string }) => AuthResult;
  signUp: (input: {
    name: string;
    email: string;
    password: string;
  }) => AuthResult;
  signOut: () => AuthResult;
  discord: () => AuthResult;
}
export default function WeddingSignIn({
  userName,
  auth,
}: {
  userName?: string;
  auth: WeddingAuthActions;
}) {
  const [joining, setJoining] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(action: () => AuthResult) {
    if (busy) return;
    setBusy(true);
    setStatus("");
    try {
      const { error } = await action();
      if (error) setStatus(error.message ?? "Please check your details.");
      else setPassword("");
    } catch {
      setStatus("Sign-in is unavailable. Please try again later.");
    } finally {
      setBusy(false);
    }
  }
  const button = (title: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      disabled={busy}
      style={[s.button, busy && { opacity: 0.5 }]}
      onPress={onPress}
    >
      <Text style={s.buttonText}>{title}</Text>
    </Pressable>
  );
  return (
    <View style={s.section}>
      <Text style={s.title}>
        {userName ? `Signed in as ${userName}` : "Your account"}
      </Text>
      {userName ? (
        button("Sign out", () => void run(auth.signOut))
      ) : (
        <>
          {joining && (
            <TextInput
              style={s.input}
              accessibilityLabel="Your name"
              placeholder="Your name"
              autoComplete="name"
              value={name}
              onChangeText={setName}
            />
          )}
          <TextInput
            style={s.input}
            accessibilityLabel="Email"
            placeholder="Email"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          <TextInput
            style={s.input}
            accessibilityLabel="Password"
            placeholder="Password, at least 8 characters"
            autoCapitalize="none"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
          {button(joining ? "Create account" : "Sign in", () => {
            if (joining && !name.trim()) {
              setStatus("Enter your name.");
              return;
            }
            void run(() =>
              joining
                ? auth.signUp({
                    name: name.trim(),
                    email: email.trim(),
                    password,
                  })
                : auth.signIn({ email: email.trim(), password }),
            );
          })}
          {button(
            joining ? "I already have an account" : "Create an account",
            () => {
              setJoining(!joining);
              setStatus("");
            },
          )}
          {button("Continue with Discord", () => void run(auth.discord))}
        </>
      )}
      {!!status && (
        <Text style={s.text} accessibilityLiveRegion="polite">
          {status}
        </Text>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  section: { marginVertical: 20 },
  title: { color: "#304638", fontSize: 21, marginVertical: 12 },
  text: { color: "#9a3b2e", fontSize: 12, lineHeight: 21, marginVertical: 5 },
  input: {
    color: "#304638",
    padding: 13,
    borderWidth: 1,
    borderColor: "#dce2d1",
    borderRadius: 5,
    backgroundColor: "#fffdf8",
    marginVertical: 5,
  },
  button: {
    borderRadius: 5,
    backgroundColor: "#eaf0df",
    padding: 13,
    marginVertical: 5,
  },
  buttonText: { color: "#304638", fontSize: 12 },
});
