import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Dimensions,
  TouchableOpacity,
} from "react-native";
import { BarChart } from "react-native-chart-kit";
import { api } from "../api/client";
import { colors, radii } from "../theme";

const screenWidth = Dimensions.get("window").width - 32;

export default function StudentDetailScreen({ route, navigation }) {
  const { studentId, courseId, studentName } = route.params;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStudentDetail = async () => {
    setError("");
    setLoading(true);
    try {
      setData(await api.getStudentDetail(studentId, courseId));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    navigation.setOptions({ title: studentName });
    loadStudentDetail();
  }, [studentId, courseId, navigation, studentName]);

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
        <TouchableOpacity
          style={styles.retryButton}
          onPress={loadStudentDetail}
        >
          <Text style={styles.retryText}>Try again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const {
    profile = {},
    summary = {},
    assessment_groups: assessmentGroups = [],
    scores = [],
    skills = [],
  } = data || {};
  const performanceScore = numberOrNull(summary.performance_score);
  const riskLevel = getRiskLevel(
    performanceScore,
    numberOrNull(summary.attendance_pct),
  );
  const strongestGroup = [...assessmentGroups]
    .filter((group) => numberOrNull(group.average_pct) !== null)
    .sort((a, b) => Number(b.average_pct) - Number(a.average_pct))[0];
  const weakestSkill = skills[0];
  const assessmentRows = [
    ["Assignments", findGroup(assessmentGroups, ["assignment", "project"])],
    ["Quizzes", findGroup(assessmentGroups, ["quiz"])],
    ["Midterm", findGroup(assessmentGroups, ["test", "midterm"])],
    ["Final Exam", findGroup(assessmentGroups, ["exam", "final"])],
  ];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: 16 }}
    >
      <Text style={styles.eyebrow}>STUDENT PERFORMANCE</Text>
      <Text style={styles.profileName}>
        {profile.first_name && profile.last_name
          ? `${profile.first_name} ${profile.last_name}`
          : studentName}
      </Text>
      <View style={styles.identityRow}>
        <View style={styles.identityItem}>
          <Text style={styles.identityLabel}>STUDENT ID</Text>
          <Text style={styles.identityValue}>
            {profile.user_id || studentId}
          </Text>
        </View>
        <View style={styles.identityItem}>
          <Text style={styles.identityLabel}>COURSE</Text>
          <Text style={styles.identityValue}>
            {profile.course_name || "Current course"}
          </Text>
        </View>
      </View>
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {studentName
              .split(" ")
              .map((part) => part[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>Performance snapshot</Text>
          <Text style={styles.cardMeta}>
            Academic progress, assessment patterns, and engagement.
          </Text>
        </View>
      </View>
      <View style={styles.metrics}>
        <View style={styles.metric}>
          <Text style={styles.metricLabel}>Performance score</Text>
          <Text style={styles.metricValue}>
            {formatPercent(performanceScore)}
          </Text>
        </View>
        <View
          style={[styles.metric, riskLevel === "High" && styles.riskMetric]}
        >
          <Text style={styles.metricLabel}>Risk level</Text>
          <Text style={styles.metricValue}>{riskLevel}</Text>
        </View>
      </View>
      <Text style={styles.section}>Academic performance</Text>
      <View style={styles.dataCard}>
        {skills.length ? (
          skills.map((skill) => (
            <MetricRow
              key={skill.objective}
              label={skill.subject_area || skill.objective}
              value={formatPercent(numberOrNull(skill.mastery_pct))}
            />
          ))
        ) : (
          <Text style={styles.empty}>No subject performance data yet.</Text>
        )}
      </View>
      <Text style={styles.section}>Assessment performance</Text>
      <View style={styles.dataCard}>
        {assessmentRows.map(([label, group]) => (
          <MetricRow
            key={label}
            label={label}
            value={formatPercent(numberOrNull(group?.average_pct))}
            detail={
              group
                ? `${group.submitted || 0}/${group.total || 0} submitted`
                : "No data"
            }
          />
        ))}
      </View>
      <Text style={styles.section}>Engagement</Text>
      <View style={styles.dataCard}>
        <MetricRow
          label="Attendance"
          value={formatPercent(numberOrNull(summary.attendance_pct))}
        />
        <MetricRow
          label="Assignments submitted"
          value={submissionRate(
            findGroup(assessmentGroups, ["assignment", "project"]),
          )}
        />
        <MetricRow
          label="Quiz participation"
          value={submissionRate(findGroup(assessmentGroups, ["quiz"]))}
        />
        <MetricRow label="LMS logins" value={summary.login_count ?? "—"} />
        <MetricRow
          label="Time spent learning"
          value={
            summary.learning_minutes == null
              ? "—"
              : `${Math.round(Number(summary.learning_minutes))} min`
          }
        />
      </View>
      <View style={styles.observation}>
        <Text style={styles.observationLabel}>OBSERVATION</Text>
        <Text style={styles.observationText}>
          {buildObservation(strongestGroup, weakestSkill)}
        </Text>
      </View>
      <Text style={styles.section}>Skill mastery chart</Text>
      {skills.length > 0 ? (
        <BarChart
          data={{
            labels: skills.map((s) => s.objective.slice(0, 8)),
            datasets: [{ data: skills.map((s) => s.mastery_pct ?? 0) }],
          }}
          width={screenWidth}
          height={220}
          fromZero
          yAxisSuffix="%"
          chartConfig={chartConfig}
          style={{ borderRadius: 10 }}
        />
      ) : (
        <Text style={styles.empty}>No skill data yet.</Text>
      )}

      <Text style={styles.section}>Recent assignments</Text>
      {scores.length === 0 && (
        <Text style={styles.empty}>No submissions yet.</Text>
      )}
      {scores.map((s, i) => (
        <View key={i} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{s.title}</Text>
            <Text style={styles.rowMeta}>
              {s.type} · {new Date(s.submitted_at).toLocaleDateString()}
            </Text>
          </View>
          <Text style={styles.rowScore}>
            {s.score}/{s.max_score}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

function numberOrNull(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function MetricRow({ label, value, detail }) {
  return (
    <View style={styles.dataRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.dataLabel}>{label}</Text>
        {detail && <Text style={styles.dataDetail}>{detail}</Text>}
      </View>
      <Text style={styles.dataValue}>{value}</Text>
    </View>
  );
}

function formatPercent(value) {
  return value === null ? "—" : `${Math.round(value)}%`;
}

function findGroup(groups, types) {
  return groups.find((group) =>
    types.includes(String(group.type || "").toLowerCase()),
  );
}

function submissionRate(group) {
  if (!group || !Number(group.total)) return "—";
  return `${Math.round((Number(group.submitted || 0) / Number(group.total)) * 100)}%`;
}

function getRiskLevel(score, attendance) {
  if (score === null && attendance === null) return "Unknown";
  if (
    (score !== null && score < 60) ||
    (attendance !== null && attendance < 70)
  )
    return "High";
  if (
    (score !== null && score < 75) ||
    (attendance !== null && attendance < 80)
  )
    return "Medium";
  return "Low";
}

function buildObservation(strongestGroup, weakestSkill) {
  if (!strongestGroup && !weakestSkill) {
    return "More assessment and skill data is needed to identify a meaningful performance pattern.";
  }
  if (strongestGroup && weakestSkill) {
    return `The student performs strongest in ${strongestGroup.type} work, while ${weakestSkill.subject_area || weakestSkill.objective} is the clearest skill area for support.`;
  }
  if (weakestSkill) {
    return `${weakestSkill.subject_area || weakestSkill.objective} is currently the clearest skill area for support.`;
  }
  return `The strongest recorded assessment area is ${strongestGroup.type}.`;
}

const chartConfig = {
  backgroundGradientFrom: "#fff",
  backgroundGradientTo: "#fff",
  color: (opacity = 1) => `rgba(37, 99, 235, ${opacity})`,
  labelColor: () => "#333",
  decimalPlaces: 0,
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.canvas },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.canvas,
  },
  eyebrow: {
    color: colors.blue,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginTop: 4,
    marginBottom: 8,
  },
  profileName: { color: colors.ink, fontSize: 28, fontWeight: "800" },
  identityRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
    marginBottom: 18,
  },
  identityItem: {
    flex: 1,
    backgroundColor: colors.cream,
    borderRadius: radii.control,
    padding: 11,
  },
  identityLabel: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },
  identityValue: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "800",
    marginTop: 5,
  },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.card,
    padding: 14,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 18,
    backgroundColor: colors.blueSoft,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  avatarText: { color: colors.blue, fontSize: 17, fontWeight: "800" },
  cardTitle: { color: colors.ink, fontSize: 15, fontWeight: "800" },
  cardMeta: { color: colors.muted, fontSize: 12, marginTop: 4 },
  metrics: { flexDirection: "row", gap: 10, marginTop: 10 },
  metric: {
    flex: 1,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#c6c6cd",
    borderRadius: 8,
    padding: 13,
  },
  metricLabel: { color: "#526176", fontSize: 12, fontWeight: "600" },
  metricValue: {
    color: "#0b1c30",
    fontSize: 24,
    fontWeight: "700",
    marginTop: 8,
  },
  riskMetric: { borderColor: "#f0b4ae", backgroundColor: "#fff4f2" },
  section: {
    fontSize: 18,
    color: "#0b1c30",
    fontWeight: "700",
    marginTop: 24,
    marginBottom: 10,
  },
  dataCard: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#c6c6cd",
    borderRadius: 8,
    paddingHorizontal: 13,
  },
  dataRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
    paddingVertical: 13,
  },
  dataRowLast: { borderBottomWidth: 0 },
  dataLabel: { color: "#0b1c30", fontSize: 14, fontWeight: "600", flex: 1 },
  dataDetail: { color: "#526176", fontSize: 11, marginTop: 3 },
  dataValue: {
    color: "#0051d5",
    fontSize: 16,
    fontWeight: "700",
    marginLeft: 12,
  },
  observation: {
    backgroundColor: "#eaf2ff",
    borderLeftWidth: 4,
    borderLeftColor: "#0051d5",
    borderRadius: 7,
    padding: 14,
    marginTop: 24,
  },
  observationLabel: {
    color: "#0051d5",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.2,
  },
  observationText: {
    color: "#0b1c30",
    fontSize: 14,
    lineHeight: 21,
    marginTop: 6,
  },
  empty: { color: "#888" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f4f6f9",
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  rowTitle: { fontSize: 15, fontWeight: "600" },
  rowMeta: { fontSize: 12, color: "#666", marginTop: 2 },
  rowScore: { fontSize: 15, fontWeight: "700", color: "#2563eb" },
  error: { color: "#b91c1c", textAlign: "center", paddingHorizontal: 24 },
  retryButton: {
    backgroundColor: "#2563eb",
    borderRadius: 8,
    padding: 12,
    marginTop: 16,
  },
  retryText: { color: "#fff", fontWeight: "600" },
});
