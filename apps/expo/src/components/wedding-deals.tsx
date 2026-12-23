import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import type { DealAction, LiveDeal } from "@acme/api/weddings/marketplace";
import { money } from "@acme/api/weddings/domain";
import { allowedDealActions, dealLabels } from "@acme/api/weddings/marketplace";

export interface DealDecision {
  id: string;
  revision: number;
  action: DealAction;
  amount?: number;
  message: string;
}
/** The couple's side of a negotiation. Suppliers use the web studio. */
export default function WeddingDeal({
  deal,
  busy,
  onDecide,
}: {
  deal: LiveDeal;
  busy: boolean;
  onDecide: (decision: DealDecision) => void;
}) {
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const allowed = allowedDealActions(deal.status, "couple");
  const total = Number(amount);
  const decide = (action: DealAction, proposed?: number) =>
    onDecide({
      id: deal.id,
      revision: deal.revision,
      action,
      amount: proposed,
      message,
    });
  const button = (title: string, onPress: () => void, disabled = false) => (
    <Pressable
      accessibilityRole="button"
      disabled={busy || disabled}
      style={[s.button, (busy || disabled) && { opacity: 0.5 }]}
      onPress={onPress}
    >
      <Text style={s.buttonText}>{title}</Text>
    </Pressable>
  );
  return (
    <View style={s.card}>
      <Text style={s.text}>{dealLabels[deal.status]}</Text>
      <Text style={s.name}>{deal.title}</Text>
      <Text style={s.text}>
        {deal.businessName} · {deal.contact} · {deal.day} · {deal.guests} guests
      </Text>
      {deal.events.map((event) => (
        <Text style={s.text} key={event.id}>
          {event.actor === "couple" ? "You" : deal.businessName}: {event.action}
          {event.amount !== null &&
            ["offer", "counter", "accept"].includes(event.action) &&
            ` ${money(event.amount)}`}
          {event.message ? ` — ${event.message}` : ""}
        </Text>
      ))}
      {allowed.includes("accept") &&
        button(`Accept ${money(deal.amount ?? 0)}`, () => decide("accept"))}
      {allowed.includes("counter") && (
        <>
          <TextInput
            style={s.input}
            accessibilityLabel="Your suggested total in TRY"
            placeholder="Suggest a different total · TRY"
            keyboardType="number-pad"
            value={amount}
            onChangeText={setAmount}
          />
          <TextInput
            style={s.input}
            accessibilityLabel="Message to the supplier"
            placeholder="Message"
            multiline
            maxLength={2000}
            value={message}
            onChangeText={setMessage}
          />
          {button(
            "Send counter-offer",
            () => decide("counter", total),
            !Number.isInteger(total) || total < 1,
          )}
        </>
      )}
      {allowed.includes("cancel") &&
        button("Cancel request", () => decide("cancel"))}
    </View>
  );
}
const s = StyleSheet.create({
  card: {
    backgroundColor: "#fffdf8",
    padding: 18,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: "#dce2d1",
    marginVertical: 12,
  },
  name: { color: "#304638", fontSize: 23, marginVertical: 10 },
  text: { color: "#7c876f", fontSize: 12, lineHeight: 21, marginVertical: 4 },
  input: {
    color: "#304638",
    padding: 13,
    borderWidth: 1,
    borderColor: "#dce2d1",
    borderRadius: 5,
    marginVertical: 5,
  },
  button: {
    backgroundColor: "#304638",
    padding: 14,
    borderRadius: 5,
    marginVertical: 6,
  },
  buttonText: { color: "white", fontSize: 12 },
});
