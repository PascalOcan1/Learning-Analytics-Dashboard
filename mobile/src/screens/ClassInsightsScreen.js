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

const SORTS = [
  { id: "score", label: "Score" },
  { id: "attendance", label: "Attendance" },
  { id: "risk", label: "At risk" },
  { id: "size", label: "Size" },
];

export default function ClassInsightsScreen({ navigation }) {
  const [role, setRole] = useState(null);
  const [courseData, setCourseData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [sortBy, setSortBy] = useState("score");

  const loadClasses = useCallback(async () => {
    setError("");
    try {
      const storedUser = await AsyncStorage.getItem("authUser");
      const user = storedUser ? JSON.parse(storedUser) : null;
      setRole(user?.role || null);
      const { courses: loadedCourses = [] } = await api.getCourses();
      const data = await Promise.all(
        loadedCourses.map(async (course) => {
          try {
            const result = await api.getCourseStudents(course.course_id);
            return { course, students: result.students || [] };
          } catch {
            return { course, students: [] };
          }
        }),
      );
      setCourseData(data);
    } catch (loadError) {
      setError(loadError.message || "Unable to load class comparison.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadClasses();
    }, [loadClasses]),
  );

  const rows = useMemo(
    () =>
      courseData.map(({ course, students }) => ({
        course,
        students,
        stats: summarizeClass(students),
      })),
    [courseData],
  );

  const overallAverage = averageOf(
    rows.map((row) => row.stats.average).filter((value) => value !== null),
  );
  const overallAttendance = averageOf(
    rows.map((row) => row.stats.attendance).filter((value) => value !== null),
  );
  const totalAtRisk = rows.reduce((sum, row) => sum + row.stats.atRisk, 0);
  const ranked = [...rows].sort((first, second) =>
    compareRows(first, second, sortBy),
  );
  const strongest = [...rows]
    .filter((row) => row.stats.average !== null)
    .sort((first, second) => second.stats.average - first.stats.average)[0];
  const neediest = [...rows]
    .filter((row) => row.stats.atRisk > 0)
    .sort((first, second) => second.stats.atRisk - first.stats.atRisk)[0];
  const chartMax = Math.max(100, ...rows.map((row) => row.stats.average || 0));

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.blue} />
      </View>
    );
  }

  if (error && courseData.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorTitle}>Comparison unavailable</Text>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable
          style={styles.retry}
          onPress={() => {
            setLoading(true);
            loadClasses();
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
            loadClasses();
          }}
          tintColor={colors.blue}
        />
      }
    >
      <Text style={styles.eyebrow}>CLASSES</Text>
      <Text style={styles.title}>Class comparison</Text>
      <Text style={styles.subtitle}>
        Rank courses by score, attendance, and support need
        {role === "admin" ? " across the institution." : "."}
      </Text>

      <View style={styles.summaryCard}>
        <SummaryStat
          label="Cohort average"
          value={formatPercent(overallAverage)}
        />
        <View style={styles.summaryRule} />
        <SummaryStat
          label="Attendance"
          value={formatPercent(overallAttendance)}
        />
        <View style={styles.summaryRule} />
        <SummaryStat label="At risk" value={String(totalAtRisk)} />
      </View>

      <View style={styles.highlightRow}>
        <Highlight
          kicker="STRONGEST CLASS"
          title={strongest?.course.course_name || "Not enough scores yet"}
          detail={
            strongest
              ? `${strongest.stats.average}% average · ${strongest.stats.size} learners`
              : "Complete assessments to compare classes."
          }
          tone="strong"
        />
        <Highlight
          kicker="NEEDS SUPPORT"
          title={neediest?.course.course_name || "No classes flagged"}
          detail={
            neediest
              ? `${neediest.stats.atRisk} at-risk learners · ${formatPercent(neediest.stats.average)} avg`
              : "Every class is currently above the risk threshold."
          }
          tone="support"
        />
      </View>

      {rows.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Score spread</Text>
          <View style={styles.chartCard}>
            {ranked.slice(0, 8).map((row) => (
              <View
                style={styles.chartRow}
                key={`chart-${row.course.course_id}`}
              >
                <Text style={styles.chartLabel} numberOfLines={1}>
                  {row.course.course_name}
                </Text>
                <View style={styles.chartTrack}>
                  <View
                    style={[
                      styles.chartFill,
                      {
                        width: `${Math.max(
                          6,
                          Math.round(
                            ((row.stats.average || 0) / chartMax) * 100,
                          ),
                        )}%`,
                        backgroundColor:
                          row.stats.atRisk > 0 ? colors.coral : colors.blue,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.chartValue}>
                  {formatPercent(row.stats.average)}
                </Text>
              </View>
            ))}
          </View>
        </>
      )}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitleInline}>Ranked classes</Text>
      </View>
      <View style={styles.sortRow}>
        {SORTS.map((option) => (
          <Pressable
            key={option.id}
            style={[
              styles.sortChip,
              sortBy === option.id && styles.sortChipActive,
            ]}
            onPress={() => setSortBy(option.id)}
          >
            <Text
              style={[
                styles.sortText,
                sortBy === option.id && styles.sortTextActive,
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {ranked.length === 0 && (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No classes to compare</Text>
          <Text style={styles.emptyText}>
            Courses will appear here once they are available.
          </Text>
        </View>
      )}

      {ranked.map((row, index) => {
        const delta =
          row.stats.average !== null && overallAverage !== null
            ? row.stats.average - overallAverage
            : null;
        return (
          <Pressable
            key={row.course.course_id}
            style={({ pressed }) => [
              styles.courseCard,
              pressed && styles.pressed,
            ]}
            onPress={() => openClass(navigation, role, row.course)}
          >
            <View style={styles.courseTop}>
              <View
                style={[styles.rank, row.stats.atRisk > 0 && styles.rankRisk]}
              >
                <Text
                  style={[
                    styles.rankText,
                    row.stats.atRisk > 0 && styles.rankTextRisk,
                  ]}
                >
                  {index + 1}
                </Text>
              </View>
              <View style={styles.courseCopy}>
                <Text style={styles.courseName}>{row.course.course_name}</Text>
                <Text style={styles.courseMeta}>
                  {row.course.subject || "General"} ·{" "}
                  {row.course.term || "Current term"}
                  {row.course.teacher_names
                    ? ` · ${row.course.teacher_names}`
                    : ""}
                </Text>
              </View>
              <Text style={styles.arrow}>›</Text>
            </View>
            <MetricBar
              label="Score"
              value={row.stats.average}
              color={colors.blue}
            />
            <MetricBar
              label="Attendance"
              value={row.stats.attendance}
              color={colors.green}
            />
            <View style={styles.courseStats}>
              <Text style={styles.stat}>
                <Text style={styles.statStrong}>{row.stats.size}</Text> students
              </Text>
              <Text style={styles.stat}>
                <Text style={styles.statStrong}>
                  {formatPercent(row.stats.passRate)}
                </Text>{" "}
                pass
              </Text>
              <Text style={[styles.stat, row.stats.atRisk > 0 && styles.risk]}>
                <Text
                  style={[
                    styles.statStrong,
                    row.stats.atRisk > 0 && styles.risk,
                  ]}
                >
                  {row.stats.atRisk}
                </Text>{" "}
                at risk
              </Text>
              <Text
                style={[
                  styles.stat,
                  delta > 0 && styles.gain,
                  delta < 0 && styles.risk,
                ]}
              >
                {formatDelta(delta)}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function openClass(navigation, role, course) {
  if (role === "admin") {
    navigation.navigate("CourseDetail", {
      courseId: course.course_id,
      courseName: course.course_name,
    });
    return;
  }
  navigation.navigate("StudentList", {
    courseId: course.course_id,
    courseName: course.course_name,
  });
}

function summarizeClass(students) {
  const scores = students
    .map((student) => Number(student.avg_score_pct))
    .filter(Number.isFinite);
  return {
    average: averageOf(scores),
    attendance: averageOf(
      students
        .map((student) => Number(student.attendance_pct))
        .filter(Number.isFinite),
    ),
    passRate: scores.length
      ? Math.round(
          (scores.filter((score) => score >= 60).length / scores.length) * 100,
        )
      : null,
    atRisk: students.filter((student) => student.at_risk).length,
    size: students.length,
  };
}

function compareRows(first, second, sortBy) {
  if (sortBy === "attendance") {
    return (second.stats.attendance ?? -1) - (first.stats.attendance ?? -1);
  }
  if (sortBy === "risk") {
    return second.stats.atRisk - first.stats.atRisk;
  }
  if (sortBy === "size") {
    return second.stats.size - first.stats.size;
  }
  return (second.stats.average ?? -1) - (first.stats.average ?? -1);
}

function averageOf(values) {
  return values.length
    ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
    : null;
}

function formatPercent(value) {
  return value === null || value === undefined ? "—" : `${value}%`;
}

function formatDelta(delta) {
  if (delta === null) return "vs cohort —";
  if (delta === 0) return "on cohort avg";
  return `${delta > 0 ? "+" : ""}${delta} vs cohort`;
}

function SummaryStat({ label, value }) {
  return (
    <View style={styles.summaryStat}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

function Highlight({ kicker, title, detail, tone }) {
  return (
    <View
      style={[styles.highlight, tone === "support" && styles.highlightSupport]}
    >
      <Text
        style={[
          styles.highlightKicker,
          tone === "support" && styles.highlightKickerSupport,
        ]}
      >
        {kicker}
      </Text>
      <Text style={styles.highlightTitle} numberOfLines={2}>
        {title}
      </Text>
      <Text style={styles.highlightDetail}>{detail}</Text>
    </View>
  );
}

function MetricBar({ label, value, color }) {
  return (
    <View style={styles.metricBar}>
      <Text style={styles.metricLabel}>{label}</Text>
      <View style={styles.barTrack}>
        <View
          style={[
            styles.barFill,
            { width: `${Math.min(100, value || 0)}%`, backgroundColor: color },
          ]}
        />
      </View>
      <Text style={styles.metricValue}>{formatPercent(value)}</Text>
    </View>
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
  summaryCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.navy,
    borderRadius: 22,
    paddingVertical: 16,
    paddingHorizontal: 10,
    marginBottom: 12,
  },
  summaryStat: { flex: 1, alignItems: "center" },
  summaryLabel: {
    color: colors.blueSoft,
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
  },
  summaryValue: {
    color: colors.paper,
    fontSize: 22,
    fontWeight: "800",
    marginTop: 6,
  },
  summaryRule: { width: 1, height: 42, backgroundColor: "#3d5a8f" },
  highlightRow: { flexDirection: "row", gap: 10, marginBottom: 8 },
  highlight: {
    flex: 1,
    backgroundColor: colors.greenSoft,
    borderRadius: radii.card,
    padding: 12,
  },
  highlightSupport: { backgroundColor: colors.redSoft },
  highlightKicker: {
    color: colors.green,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  highlightKickerSupport: { color: colors.red },
  highlightTitle: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: "800",
    marginTop: 6,
  },
  highlightDetail: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 19,
    fontWeight: "800",
    marginTop: 18,
    marginBottom: 10,
  },
  sectionHeader: { marginTop: 18, marginBottom: 10 },
  sectionTitleInline: { color: colors.ink, fontSize: 19, fontWeight: "800" },
  chartCard: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.card,
    padding: 14,
  },
  chartRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  chartLabel: {
    width: 78,
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
  },
  chartTrack: {
    flex: 1,
    height: 8,
    backgroundColor: colors.blueSoft,
    borderRadius: 4,
    overflow: "hidden",
    marginHorizontal: 8,
  },
  chartFill: { height: "100%", borderRadius: 4 },
  chartValue: {
    width: 38,
    color: colors.ink,
    fontSize: 11,
    fontWeight: "800",
    textAlign: "right",
  },
  sortRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  sortChip: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  sortChipActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  sortText: { color: colors.muted, fontSize: 12, fontWeight: "800" },
  sortTextActive: { color: colors.paper },
  emptyCard: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.card,
    padding: 18,
  },
  emptyTitle: { color: colors.ink, fontSize: 16, fontWeight: "800" },
  emptyText: { color: colors.muted, fontSize: 13, marginTop: 4 },
  courseCard: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.card,
    padding: 14,
    marginBottom: 10,
  },
  pressed: { opacity: 0.7 },
  courseTop: { flexDirection: "row", alignItems: "center" },
  rank: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.blueSoft,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  rankRisk: { backgroundColor: colors.redSoft },
  rankText: { color: colors.blue, fontSize: 13, fontWeight: "800" },
  rankTextRisk: { color: colors.red },
  courseCopy: { flex: 1 },
  courseName: { color: colors.ink, fontSize: 16, fontWeight: "800" },
  courseMeta: { color: colors.muted, fontSize: 12, marginTop: 3 },
  arrow: { color: colors.blue, fontSize: 26, fontWeight: "300" },
  metricBar: { flexDirection: "row", alignItems: "center", marginTop: 10 },
  metricLabel: {
    width: 78,
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
  },
  barTrack: {
    flex: 1,
    height: 7,
    backgroundColor: colors.blueSoft,
    borderRadius: 4,
    overflow: "hidden",
    marginRight: 8,
  },
  barFill: { height: "100%", borderRadius: 4 },
  metricValue: {
    width: 38,
    color: colors.ink,
    fontSize: 12,
    fontWeight: "800",
    textAlign: "right",
  },
  courseStats: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: 10,
    gap: 6,
  },
  stat: { color: colors.muted, fontSize: 12 },
  statStrong: { color: colors.ink, fontWeight: "800" },
  risk: { color: colors.red },
  gain: { color: colors.green },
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
