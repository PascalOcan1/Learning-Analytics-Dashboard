import React, { useCallback, useState } from "react";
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

export default function StudentAnalyticsScreen() {
  const [details, setDetails] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async () => {
    setError("");
    try {
      const storedUser = await AsyncStorage.getItem("authUser");
      const user = storedUser ? JSON.parse(storedUser) : null;
      if (!user?.user_id)
        throw new Error("Your account details are unavailable.");
      const { courses: loadedCourses = [] } = await api.getCourses();
      const loadedDetails = await Promise.all(
        loadedCourses.map((course) =>
          api.getStudentDetail(user.user_id, course.course_id),
        ),
      );
      setCourses(loadedCourses);
      setDetails(loadedDetails);
    } catch (loadError) {
      setError(loadError.message || "Unable to load your analytics.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAnalytics();
    }, [loadAnalytics]),
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.blue} />
      </View>
    );
  }

  if (error && !details.length) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorTitle}>Analytics unavailable</Text>
        <Text style={styles.empty}>{error}</Text>
        <Pressable style={styles.retry} onPress={loadAnalytics}>
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  const scores = details
    .flatMap((detail) => detail.scores || [])
    .map((score) => (Number(score.score) / Number(score.max_score)) * 100)
    .filter(Number.isFinite);
  const average = scores.length
    ? Math.round(
        scores.reduce((total, score) => total + score, 0) / scores.length,
      )
    : null;
  const skills = details
    .flatMap((detail) => detail.skills || [])
    .sort(
      (first, second) =>
        Number(second.mastery_pct || 0) - Number(first.mastery_pct || 0),
    );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadAnalytics();
          }}
          tintColor={colors.blue}
        />
      }
    >
      <Text style={styles.eyebrow}>MY ANALYTICS</Text>
      <Text style={styles.title}>Understand your progress</Text>
      <Text style={styles.subtitle}>
        A focused view of your performance across enrolled courses.
      </Text>
      <View style={styles.summary}>
        <Text style={styles.summaryLabel}>Overall average</Text>
        <Text style={styles.summaryValue}>
          {average === null ? "—" : `${average}%`}
        </Text>
        <Text style={styles.summaryMeta}>
          {scores.length} assessment records
        </Text>
      </View>
      <Text style={styles.section}>Course performance</Text>
      <View style={styles.card}>
        {courses.length ? (
          courses.map((course, index) => {
            const courseScores = (details[index]?.scores || [])
              .map(
                (score) =>
                  (Number(score.score) / Number(score.max_score)) * 100,
              )
              .filter(Number.isFinite);
            const courseAverage = courseScores.length
              ? Math.round(
                  courseScores.reduce((total, score) => total + score, 0) /
                    courseScores.length,
                )
              : null;
            return (
              <View style={styles.courseRow} key={course.course_id}>
                <View style={styles.courseCopy}>
                  <Text style={styles.rowLabel} numberOfLines={1}>
                    {course.course_name}
                  </Text>
                  <Text style={styles.courseMeta}>
                    {course.subject || "General"} · {courseScores.length}{" "}
                    assessments
                  </Text>
                  <View style={styles.track}>
                    <View
                      style={[styles.fill, { width: `${courseAverage || 0}%` }]}
                    />
                  </View>
                </View>
                <Text
                  style={[
                    styles.rowValue,
                    courseAverage !== null &&
                      courseAverage < 60 &&
                      styles.needsAttention,
                  ]}
                >
                  {courseAverage === null ? "—" : `${courseAverage}%`}
                </Text>
              </View>
            );
          })
        ) : (
          <Text style={styles.empty}>
            Enroll in a course to start tracking performance.
          </Text>
        )}
      </View>
      <Text style={styles.section}>Topic mastery</Text>
      <View style={styles.card}>
        {skills.length ? (
          skills.slice(0, 8).map((skill) => (
            <View
              style={styles.row}
              key={`${skill.objective}-${skill.subject_area}`}
            >
              <Text style={styles.rowLabel}>
                {skill.subject_area || skill.objective}
              </Text>
              <Text
                style={[
                  styles.rowValue,
                  Number(skill.mastery_pct) < 75 && styles.needsAttention,
                ]}
              >
                {Math.round(Number(skill.mastery_pct))}%
              </Text>
            </View>
          ))
        ) : (
          <Text style={styles.empty}>
            Topic analytics will appear after assessments are recorded.
          </Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.canvas,
  },
  errorTitle: { color: colors.ink, fontSize: 18, fontWeight: "800" },
  retry: {
    backgroundColor: colors.navy,
    borderRadius: radii.control,
    marginTop: 14,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  retryText: { color: colors.paper, fontWeight: "800" },
  content: { padding: 20, paddingBottom: 40 },
  eyebrow: {
    color: colors.blue,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  title: { color: colors.ink, fontSize: 29, fontWeight: "800", marginTop: 8 },
  subtitle: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 6,
    marginBottom: 20,
  },
  summary: { backgroundColor: colors.navy, borderRadius: 22, padding: 20 },
  summaryLabel: { color: colors.blueSoft, fontSize: 12, fontWeight: "700" },
  summaryValue: {
    color: colors.paper,
    fontSize: 40,
    fontWeight: "800",
    marginTop: 8,
  },
  summaryMeta: { color: colors.blueSoft, fontSize: 12, marginTop: 5 },
  section: {
    color: colors.ink,
    fontSize: 19,
    fontWeight: "800",
    marginTop: 26,
    marginBottom: 10,
  },
  card: {
    backgroundColor: colors.paper,
    borderColor: colors.line,
    borderRadius: radii.card,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  courseRow: {
    alignItems: "center",
    borderBottomColor: colors.line,
    borderBottomWidth: 1,
    flexDirection: "row",
    paddingVertical: 14,
  },
  courseCopy: { flex: 1, marginRight: 12 },
  courseMeta: { color: colors.muted, fontSize: 12, marginTop: 4 },
  track: {
    backgroundColor: colors.blueSoft,
    borderRadius: 3,
    height: 6,
    marginTop: 9,
    overflow: "hidden",
  },
  fill: { backgroundColor: colors.green, borderRadius: 3, height: "100%" },
  row: {
    borderBottomColor: colors.line,
    borderBottomWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 14,
  },
  rowLabel: { color: colors.ink, flex: 1, fontSize: 14, fontWeight: "700" },
  rowValue: { color: colors.green, fontSize: 15, fontWeight: "800" },
  needsAttention: { color: colors.red },
  empty: { color: colors.muted, paddingVertical: 16 },
});
