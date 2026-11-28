import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { api } from "../api/client";
import { colors, radii } from "../theme";

export default function AdminScreen({ navigation }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadAdmin = useCallback(async () => {
    setError("");
    try {
      setData(await api.getAdminSummary());
    } catch (loadError) {
      setError(loadError.message || "Unable to load administration data.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.blue} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
        <Pressable
          style={styles.retry}
          onPress={() => {
            setLoading(true);
            loadAdmin();
          }}
        >
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  const counts = data?.counts || {};
  const courseCount = Number(counts.courses || 0);
  const assignedCourses = Number(counts.assigned_courses || 0);
  const unassignedCourses = Number(counts.unassigned_courses || 0);
  const unassignedTeachers = Number(counts.unassigned_teachers || 0);
  const atRisk = Number(counts.at_risk_flags || 0);
  const coverage = courseCount
    ? Math.round((assignedCourses / courseCount) * 100)
    : null;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadAdmin();
          }}
          tintColor={colors.blue}
        />
      }
    >
      <Text style={styles.eyebrow}>ADMINISTRATION</Text>
      <Text style={styles.title}>Institution overview</Text>
      <Text style={styles.subtitle}>
        A snapshot of staffing, coverage, and learners who may need attention.
        Directories live in Courses, Classes, and Alerts.
      </Text>

      <View style={styles.pulseCard}>
        <View>
          <Text style={styles.kicker}>STAFFING COVERAGE</Text>
          <Text style={styles.pulseValue}>
            {coverage === null ? "—" : `${coverage}%`}
          </Text>
        </View>
        <Text style={styles.pulseCopy}>
          {assignedCourses} of {courseCount} courses have at least one teacher.
        </Text>
      </View>

      <View style={styles.grid}>
        <Metric label="Students" value={counts.students} />
        <Metric label="Teachers" value={counts.teachers} />
        <Metric label="Courses" value={counts.courses} />
        <Metric label="Enrollments" value={counts.active_enrollments} />
        <Metric label="Upcoming work" value={counts.upcoming_assessments} />
        <Metric label="Open alerts" value={atRisk} />
      </View>

      <Text style={styles.section}>Needs attention</Text>
      <AttentionRow
        count={unassignedCourses}
        title={
          unassignedCourses
            ? "Courses without a teacher"
            : "Every course has a teacher"
        }
        detail={
          unassignedCourses
            ? "Open All Courses to allocate a teacher."
            : "Staffing is complete across the catalog."
        }
        tone={unassignedCourses ? "warn" : "ok"}
        action="Courses"
        onPress={() => navigation.navigate("Courses")}
      />
      <AttentionRow
        count={unassignedTeachers}
        title={
          unassignedTeachers
            ? "Teachers without a course"
            : "Every teacher is assigned"
        }
        detail={
          unassignedTeachers
            ? "Assign these teachers from a course detail page."
            : "No idle teacher accounts right now."
        }
        tone={unassignedTeachers ? "warn" : "ok"}
        action="Courses"
        onPress={() => navigation.navigate("Courses")}
      />
      <AttentionRow
        count={atRisk}
        title={atRisk ? "At-risk student flags" : "No at-risk flags"}
        detail={
          atRisk
            ? "Score below 60% or attendance below 80% in a course."
            : "Current records are above the risk thresholds."
        }
        tone={atRisk ? "alert" : "ok"}
        action="Alerts"
        onPress={() => navigation.navigate("Alerts")}
      />

      <Text style={styles.section}>Go to</Text>
      <Shortcut
        title="All courses"
        detail="Open a course to see students and allocate teachers."
        onPress={() => navigation.navigate("Courses")}
      />
      <Shortcut
        title="Class comparison"
        detail="Compare performance across the institution."
        onPress={() => navigation.navigate("ClassInsights")}
      />
      <Shortcut
        title="Alerts"
        detail="Review learners who may need a follow-up."
        onPress={() => navigation.navigate("Alerts")}
      />
    </ScrollView>
  );
}

function Metric({ label, value }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value ?? "—"}</Text>
    </View>
  );
}

function AttentionRow({ count, title, detail, tone, action, onPress }) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.attention,
        styles[`attention${tone}`],
        pressed && styles.pressed,
      ]}
      onPress={onPress}
    >
      <View style={[styles.countBadge, styles[`badge${tone}`]]}>
        <Text style={[styles.countValue, styles[`count${tone}`]]}>{count}</Text>
      </View>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowMeta}>{detail}</Text>
      </View>
      <Text style={styles.link}>{action}</Text>
    </Pressable>
  );
}

function Shortcut({ title, detail, onPress }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.shortcut, pressed && styles.pressed]}
      onPress={onPress}
    >
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowMeta}>{detail}</Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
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
    letterSpacing: 1.4,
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
  pulseCard: {
    backgroundColor: colors.navy,
    borderRadius: 22,
    padding: 18,
    marginBottom: 16,
  },
  kicker: {
    color: colors.blueSoft,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  pulseValue: {
    color: colors.paper,
    fontSize: 36,
    fontWeight: "800",
    marginTop: 6,
  },
  pulseCopy: {
    color: colors.blueSoft,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metric: {
    width: "31%",
    minWidth: 95,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.card,
    padding: 11,
  },
  metricLabel: { color: colors.muted, fontSize: 10, fontWeight: "700" },
  metricValue: {
    color: colors.ink,
    fontSize: 23,
    fontWeight: "800",
    marginTop: 9,
  },
  section: {
    color: colors.ink,
    fontSize: 19,
    fontWeight: "800",
    marginTop: 28,
    marginBottom: 10,
  },
  attention: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radii.card,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
  },
  attentionwarn: {
    backgroundColor: colors.cream,
    borderColor: colors.line,
  },
  attentionalert: {
    backgroundColor: colors.redSoft,
    borderColor: colors.line,
  },
  attentionok: {
    backgroundColor: colors.paper,
    borderColor: colors.line,
  },
  countBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  badgewarn: { backgroundColor: colors.amberSoft },
  badgealert: { backgroundColor: colors.coral },
  badgeok: { backgroundColor: colors.greenSoft },
  countValue: { fontSize: 16, fontWeight: "800" },
  countwarn: { color: colors.amber },
  countalert: { color: colors.paper },
  countok: { color: colors.green },
  rowCopy: { flex: 1 },
  rowTitle: { color: colors.ink, fontSize: 15, fontWeight: "800" },
  rowMeta: { color: colors.muted, fontSize: 12, marginTop: 4, lineHeight: 17 },
  link: { color: colors.blue, fontSize: 12, fontWeight: "800", marginLeft: 8 },
  shortcut: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.card,
    padding: 14,
    marginBottom: 8,
  },
  chevron: { color: colors.blue, fontSize: 26, fontWeight: "300" },
  pressed: { opacity: 0.7 },
  error: { color: colors.red, textAlign: "center" },
  retry: {
    backgroundColor: colors.navy,
    borderRadius: radii.control,
    paddingHorizontal: 18,
    paddingVertical: 11,
    marginTop: 16,
  },
  retryText: { color: colors.paper, fontWeight: "800" },
});
