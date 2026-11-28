import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../api/client";
import { colors, radii } from "../theme";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "both", label: "Both" },
  { id: "score", label: "Score" },
  { id: "attendance", label: "Attendance" },
];

export default function AlertsScreen({ navigation }) {
  const [alerts, setAlerts] = useState([]);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");

  const loadAlerts = useCallback(async () => {
    setError("");
    try {
      const storedUser = await AsyncStorage.getItem("authUser");
      setRole(storedUser ? JSON.parse(storedUser)?.role : null);
      const { courses = [] } = await api.getCourses();
      const results = await Promise.all(
        courses.map(async (course) => {
          try {
            const response = await api.getCourseStudents(course.course_id);
            return (response.students || [])
              .filter((student) => student.at_risk)
              .map((student) => ({
                student,
                course,
                reason: classifyRisk(student),
              }));
          } catch {
            return [];
          }
        }),
      );
      setAlerts(results.flat().sort(compareSeverity));
    } catch (loadError) {
      setError(loadError.message || "Unable to load alerts.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAlerts();
    }, [loadAlerts]),
  );

  const counts = useMemo(() => {
    return alerts.reduce(
      (totals, item) => {
        totals[item.reason.type] += 1;
        return totals;
      },
      { score: 0, attendance: 0, both: 0 },
    );
  }, [alerts]);

  const visible =
    filter === "all"
      ? alerts
      : alerts.filter((item) => item.reason.type === filter);
  const classesAffected = new Set(visible.map((item) => item.course.course_id))
    .size;
  const busiestClass = useMemo(() => {
    const byCourse = new Map();
    alerts.forEach((item) => {
      const current = byCourse.get(item.course.course_id) || {
        course: item.course,
        count: 0,
      };
      current.count += 1;
      byCourse.set(item.course.course_id, current);
    });
    return [...byCourse.values()].sort(
      (first, second) => second.count - first.count,
    )[0];
  }, [alerts]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.blue} />
      </View>
    );
  }

  if (error && alerts.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorTitle}>Alerts unavailable</Text>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable
          style={styles.retry}
          onPress={() => {
            setLoading(true);
            loadAlerts();
          }}
        >
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadAlerts();
          }}
          tintColor={colors.blue}
        />
      }
    >
      <Text style={styles.eyebrow}>ALERTS</Text>
      <Text style={styles.title}>Who needs attention</Text>
      <Text style={styles.subtitle}>
        Learners below 60% score or 80% attendance, ranked by urgency.
      </Text>

      <View style={styles.banner}>
        <Text style={styles.bannerValue}>{alerts.length}</Text>
        <View style={styles.bannerCopy}>
          <Text style={styles.bannerTitle}>
            {alerts.length === 1 ? "active alert" : "active alerts"}
          </Text>
          <Text style={styles.bannerText}>
            {classesAffected} {classesAffected === 1 ? "class" : "classes"} ·{" "}
            {counts.both} both · {counts.score} score · {counts.attendance}{" "}
            attendance
          </Text>
        </View>
      </View>

      {busiestClass && (
        <Pressable
          style={({ pressed }) => [styles.focusCard, pressed && styles.pressed]}
          onPress={() =>
            role === "admin"
              ? navigation.navigate("CourseDetail", {
                  courseId: busiestClass.course.course_id,
                  courseName: busiestClass.course.course_name,
                })
              : navigation.navigate("StudentList", {
                  courseId: busiestClass.course.course_id,
                  courseName: busiestClass.course.course_name,
                })
          }
        >
          <Text style={styles.focusKicker}>HIGHEST CONCENTRATION</Text>
          <Text style={styles.focusTitle}>
            {busiestClass.course.course_name}
          </Text>
          <Text style={styles.focusMeta}>
            {busiestClass.count}{" "}
            {busiestClass.count === 1 ? "learner" : "learners"} flagged in this
            class.
          </Text>
        </Pressable>
      )}

      <View style={styles.filterRow}>
        {FILTERS.map((option) => (
          <Pressable
            key={option.id}
            style={[
              styles.filterChip,
              filter === option.id && styles.filterChipActive,
            ]}
            onPress={() => setFilter(option.id)}
          >
            <Text
              style={[
                styles.filterText,
                filter === option.id && styles.filterTextActive,
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {visible.length === 0 && (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>
            {alerts.length ? "No alerts in this filter" : "No active alerts"}
          </Text>
          <Text style={styles.emptyText}>
            {alerts.length
              ? "Try another category to see remaining learners."
              : "Current records are above the configured risk thresholds."}
          </Text>
        </View>
      )}

      {visible.map((item) => (
        <Pressable
          key={`${item.course.course_id}-${item.student.student_id}`}
          style={({ pressed }) => [
            styles.alertCard,
            styles[`tone${item.reason.type}`],
            pressed && styles.pressed,
          ]}
          onPress={() =>
            navigation.navigate("StudentDetail", {
              studentId: item.student.student_id,
              courseId: item.course.course_id,
              studentName: `${item.student.first_name} ${item.student.last_name}`,
            })
          }
        >
          <View
            style={[styles.reasonBadge, styles[`badge${item.reason.type}`]]}
          >
            <Text
              style={[styles.reasonText, styles[`reason${item.reason.type}`]]}
            >
              {item.reason.short}
            </Text>
          </View>
          <View style={styles.alertCopy}>
            <Text style={styles.alertType}>{item.reason.label}</Text>
            <Text style={styles.studentName}>
              {item.student.first_name} {item.student.last_name}
            </Text>
            <Text style={styles.courseName}>{item.course.course_name}</Text>
            <Text style={styles.alertMeta}>
              Score {formatValue(item.student.avg_score_pct)} · Attendance{" "}
              {formatValue(item.student.attendance_pct)}
            </Text>
            <Text style={styles.nextStep}>{item.reason.nextStep}</Text>
          </View>
          <Text style={styles.arrow}>›</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function classifyRisk(student) {
  const score = Number(student.avg_score_pct);
  const attendance = Number(student.attendance_pct);
  const scoreRisk = Number.isFinite(score) && score < 60;
  const attendanceRisk = Number.isFinite(attendance) && attendance < 80;
  if (scoreRisk && attendanceRisk) {
    return {
      type: "both",
      short: "Both",
      label: "SCORE + ATTENDANCE",
      nextStep: "Check in soon. Both performance and presence are off track.",
    };
  }
  if (attendanceRisk) {
    return {
      type: "attendance",
      short: "Att.",
      label: "ATTENDANCE",
      nextStep: "Review recent absences and follow up on missed classes.",
    };
  }
  return {
    type: "score",
    short: "Score",
    label: "PERFORMANCE",
    nextStep: "Open the student record and review recent assessments.",
  };
}

function compareSeverity(first, second) {
  const rank = { both: 0, score: 1, attendance: 2 };
  const typeDelta = rank[first.reason.type] - rank[second.reason.type];
  if (typeDelta !== 0) return typeDelta;
  const firstScore = Number(first.student.avg_score_pct);
  const secondScore = Number(second.student.avg_score_pct);
  return (
    (Number.isFinite(firstScore) ? firstScore : 100) -
    (Number.isFinite(secondScore) ? secondScore : 100)
  );
}

function formatValue(value) {
  return value == null || value === "" ? "—" : `${value}%`;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    backgroundColor: colors.canvas,
  },
  content: { padding: 20, paddingBottom: 40 },
  eyebrow: {
    color: colors.blue,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  title: { color: colors.ink, fontSize: 30, fontWeight: "800" },
  subtitle: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 6,
    marginBottom: 22,
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.redSoft,
    borderRadius: radii.card,
    padding: 16,
    marginBottom: 12,
  },
  bannerValue: {
    color: colors.red,
    fontSize: 34,
    fontWeight: "800",
    marginRight: 14,
  },
  bannerCopy: { flex: 1 },
  bannerTitle: { color: colors.ink, fontSize: 16, fontWeight: "800" },
  bannerText: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 3,
    lineHeight: 17,
  },
  focusCard: {
    backgroundColor: colors.navy,
    borderRadius: radii.card,
    padding: 16,
    marginBottom: 16,
  },
  focusKicker: {
    color: colors.blueSoft,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  focusTitle: {
    color: colors.paper,
    fontSize: 17,
    fontWeight: "800",
    marginTop: 6,
  },
  focusMeta: { color: colors.blueSoft, fontSize: 12, marginTop: 4 },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
  },
  filterChip: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  filterChipActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  filterText: { color: colors.muted, fontSize: 12, fontWeight: "800" },
  filterTextActive: { color: colors.paper },
  emptyCard: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.card,
    padding: 18,
  },
  emptyTitle: { color: colors.ink, fontSize: 16, fontWeight: "800" },
  emptyText: {
    color: colors.muted,
    fontSize: 13,
    marginTop: 5,
    lineHeight: 19,
  },
  alertCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderLeftWidth: 4,
    borderRadius: radii.card,
    padding: 14,
    marginBottom: 10,
  },
  tonescore: { borderLeftColor: colors.amber },
  toneattendance: { borderLeftColor: colors.blue },
  toneboth: { borderLeftColor: colors.red },
  reasonBadge: {
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginRight: 10,
    marginTop: 2,
  },
  badgescore: { backgroundColor: colors.amberSoft },
  badgeattendance: { backgroundColor: colors.blueSoft },
  badgeboth: { backgroundColor: colors.redSoft },
  reasonText: { fontSize: 10, fontWeight: "800" },
  reasonscore: { color: colors.amber },
  reasonattendance: { color: colors.blue },
  reasonboth: { color: colors.red },
  alertCopy: { flex: 1 },
  alertType: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  studentName: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "800",
    marginTop: 4,
  },
  courseName: { color: colors.muted, fontSize: 13, marginTop: 2 },
  alertMeta: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 8,
  },
  nextStep: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 6 },
  arrow: { color: colors.blue, fontSize: 24, fontWeight: "300", marginLeft: 6 },
  pressed: { opacity: 0.7 },
  errorTitle: { color: colors.ink, fontSize: 18, fontWeight: "800" },
  errorText: { color: colors.muted, textAlign: "center", marginTop: 8 },
  retry: {
    backgroundColor: colors.navy,
    borderRadius: radii.control,
    paddingHorizontal: 18,
    paddingVertical: 12,
    marginTop: 16,
  },
  retryText: { color: colors.paper, fontWeight: "800" },
});
