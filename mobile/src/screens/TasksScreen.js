import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, radii } from "../theme";

export default function TasksScreen() {
  return (
    <View style={styles.screen}>
      <Text style={styles.eyebrow}>TASKS</Text>
      <Text style={styles.title}>Your academic tasks</Text>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Task data is not available yet</Text>
        <Text style={styles.cardText}>
          Assignments, quizzes, and due dates will appear here when the
          assessment task API is connected.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas, padding: 20 },
  eyebrow: {
    color: colors.blue,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  title: { color: colors.ink, fontSize: 29, fontWeight: "800", marginTop: 8 },
  card: {
    backgroundColor: colors.paper,
    borderColor: colors.line,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: 24,
    padding: 18,
  },
  cardTitle: { color: colors.ink, fontSize: 16, fontWeight: "800" },
  cardText: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 7 },
});
