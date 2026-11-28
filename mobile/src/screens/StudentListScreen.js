import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { api } from "../api/client";
import { colors, radii } from "../theme";

export default function StudentListScreen({ route, navigation }) {
  const { courseId, courseName } = route.params;
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStudents = async () => {
    setError("");
    setLoading(true);
    try {
      const { students: loadedStudents } =
        await api.getCourseStudents(courseId);
      setStudents(loadedStudents);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    navigation.setOptions({ title: courseName });
    loadStudents();
  }, [courseId, courseName, navigation]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadStudents}>
          <Text style={styles.retryText}>Try again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: colors.canvas }}
      data={students}
      keyExtractor={(item) => String(item.student_id)}
      contentContainerStyle={styles.list}
      renderItem={({ item }) => (
        <TouchableOpacity
          style={[styles.card, item.at_risk && styles.cardAtRisk]}
          onPress={() =>
            navigation.navigate("StudentDetail", {
              studentId: item.student_id,
              courseId,
              studentName: `${item.first_name} ${item.last_name}`,
            })
          }
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>
              {item.first_name} {item.last_name}
            </Text>
            <Text style={styles.meta}>
              Avg score: {item.avg_score_pct ?? "—"}% · Attendance:{" "}
              {item.attendance_pct ?? "—"}%
            </Text>
          </View>
          {item.at_risk && <Text style={styles.badge}>At risk</Text>}
        </TouchableOpacity>
      )}
      ListEmptyComponent={
        <Text style={styles.empty}>No students enrolled.</Text>
      }
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  list: { padding: 16 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.card,
    padding: 16,
    marginBottom: 12,
  },
  cardAtRisk: { backgroundColor: "#fdecea" },
  name: { color: colors.ink, fontSize: 16, fontWeight: "800" },
  meta: { fontSize: 13, color: colors.muted, marginTop: 4 },
  badge: {
    backgroundColor: colors.coral,
    color: colors.paper,
    fontSize: 12,
    fontWeight: "700",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
    overflow: "hidden",
  },
  empty: { textAlign: "center", marginTop: 40, color: colors.muted },
  error: { color: colors.red, textAlign: "center", paddingHorizontal: 24 },
  retryButton: {
    backgroundColor: colors.navy,
    borderRadius: radii.control,
    padding: 12,
    marginTop: 16,
  },
  retryText: { color: colors.paper, fontWeight: "800" },
});
