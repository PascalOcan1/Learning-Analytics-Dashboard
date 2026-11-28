import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import { colors, radii, shadows } from "../theme";

export default function StudentCoursesScreen({ navigation }) {
  const [user, setUser] = useState(null);
  const [enrolled, setEnrolled] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [activeCount, setActiveCount] = useState(0);
  const [maxCourses, setMaxCourses] = useState(6);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const loadCourses = useCallback(async () => {
    setError("");
    try {
      const storedUser = await AsyncStorage.getItem("authUser");
      setUser(storedUser ? JSON.parse(storedUser) : null);
      const data = await api.getCourses();
      setEnrolled(data.courses || []);
      setCatalog(data.catalog || []);
      setActiveCount(Number(data.enrollment?.active ?? data.courses?.length ?? 0));
      setMaxCourses(Number(data.enrollment?.max ?? 6));
    } catch (loadError) {
      setError(loadError.message || "Unable to load courses.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadCourses();
    }, [loadCourses]),
  );

  const atLimit = activeCount >= maxCourses;
  const available = catalog.filter((course) => !Number(course.enrolled));

  const enroll = async (course) => {
    if (atLimit) {
      Alert.alert("Course limit reached", `You can take up to ${maxCourses} courses at a time. Drop one first.`);
      return;
    }
    setBusyId(course.course_id);
    try {
      await api.updateEnrollment(course.course_id, "enroll");
      await loadCourses();
    } catch (enrollError) {
      Alert.alert("Unable to enroll", enrollError.message);
    } finally {
      setBusyId(null);
    }
  };

  const dropCourse = (course) => {
    Alert.alert(
      "Drop course",
      `Drop ${course.course_name}? This frees one of your ${maxCourses} course slots.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Drop",
          style: "destructive",
          onPress: async () => {
            setBusyId(course.course_id);
            try {
              await api.updateEnrollment(course.course_id, "drop");
              await loadCourses();
            } catch (dropError) {
              Alert.alert("Unable to drop course", dropError.message);
            } finally {
              setBusyId(null);
            }
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.blue} />
      </View>
    );
  }

  if (error && enrolled.length === 0 && catalog.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
        <Pressable style={styles.retry} onPress={loadCourses}>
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
            loadCourses();
          }}
          tintColor={colors.blue}
        />
      }
    >
      <Text style={styles.eyebrow}>MY COURSES</Text>
      <Text style={styles.title}>Course Overview</Text>
      <Text style={styles.subtitle}>
        Enroll in up to {maxCourses} courses at a time. Open a course to see your progress.
      </Text>

      <View style={styles.slotCard}>
        <View pointerEvents="none" style={styles.slotAccent} />
        <Text style={styles.slotLabel}>ENROLLMENT SLOTS</Text>
        <Text style={styles.slotValue}>
          {activeCount}/{maxCourses}
        </Text>
        <View style={styles.slotTrack}>
          <View
            style={[
              styles.slotFill,
              { width: `${Math.min(100, (activeCount / maxCourses) * 100)}%` },
            ]}
          />
        </View>
        <Text style={styles.slotMeta}>
          {atLimit
            ? "You are at the limit. Drop a course to enroll in another."
            : `${maxCourses - activeCount} ${maxCourses - activeCount === 1 ? "slot" : "slots"} remaining.`}
        </Text>
      </View>

      <Text style={styles.section}>Enrolled</Text>
      {enrolled.length === 0 && (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No courses yet</Text>
          <Text style={styles.emptyText}>Browse the catalog below and enroll in a class to get started.</Text>
        </View>
      )}
      {enrolled.map((course) => (
        <View style={styles.courseCard} key={course.course_id}>
          <Pressable
            onPress={() =>
              navigation.navigate("StudentDetail", {
                studentId: user?.user_id,
                courseId: course.course_id,
                studentName: course.course_name,
              })
            }
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Text style={styles.courseName}>{course.course_name}</Text>
            <Text style={styles.meta}>
              {course.subject || "General"} · {course.term || "Current term"}
            </Text>
            {!!course.teacher_names && (
              <Text style={styles.teacher}>Teacher: {course.teacher_names}</Text>
            )}
          </Pressable>
          <View style={styles.actions}>
            <Pressable
              style={styles.primaryButton}
              onPress={() =>
                navigation.navigate("StudentDetail", {
                  studentId: user?.user_id,
                  courseId: course.course_id,
                  studentName: course.course_name,
                })
              }
            >
              <Text style={styles.primaryText}>Open</Text>
            </Pressable>
            <Pressable
              style={styles.secondaryButton}
              disabled={busyId === course.course_id}
              onPress={() => dropCourse(course)}
            >
              <Text style={styles.secondaryText}>Drop</Text>
            </Pressable>
          </View>
        </View>
      ))}

      <Text style={styles.section}>Browse catalog</Text>
      {available.length === 0 && (
        <Text style={styles.emptyText}>There are no other courses available to join.</Text>
      )}
      {available.map((course) => (
        <View style={styles.courseCard} key={course.course_id}>
          <Text style={styles.courseName}>{course.course_name}</Text>
          <Text style={styles.meta}>
            {course.subject || "General"} · {course.term || "Current term"}
          </Text>
          {!!course.teacher_names && (
            <Text style={styles.teacher}>Teacher: {course.teacher_names}</Text>
          )}
          <Pressable
            style={[styles.enrollButton, atLimit && styles.enrollDisabled]}
            disabled={busyId === course.course_id}
            onPress={() => enroll(course)}
          >
            <Text style={styles.enrollText}>{atLimit ? "Limit reached" : "Enroll"}</Text>
          </Pressable>
        </View>
      ))}
    </ScrollView>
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
  eyebrow: { color: colors.blue, fontSize: 11, fontWeight: "800", letterSpacing: 1.5 },
  title: { color: colors.ink, fontSize: 29, fontWeight: "800", marginTop: 8 },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 6, marginBottom: 18 },
  slotCard: {
    backgroundColor: colors.navy,
    borderRadius: radii.lg,
    overflow: "hidden",
    padding: 18,
    marginBottom: 8,
    ...shadows.raised,
  },
  slotAccent: {
    position: "absolute",
    width: 116,
    height: 116,
    top: -42,
    right: -24,
    borderRadius: 58,
    backgroundColor: "rgba(242,141,160,0.18)",
  },
  slotLabel: { color: colors.blueSoft, fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  slotValue: { color: colors.paper, fontSize: 34, fontWeight: "800", marginTop: 6 },
  slotTrack: {
    height: 8,
    backgroundColor: "#3d5a8f",
    borderRadius: 4,
    overflow: "hidden",
    marginTop: 12,
  },
  slotFill: { height: "100%", backgroundColor: colors.coral, borderRadius: 4 },
  slotMeta: { color: colors.blueSoft, fontSize: 12, marginTop: 8 },
  section: { color: colors.ink, fontSize: 18, fontWeight: "800", marginTop: 24, marginBottom: 10 },
  emptyCard: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: 16,
  },
  emptyTitle: { color: colors.ink, fontSize: 16, fontWeight: "800" },
  emptyText: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 4 },
  courseCard: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.md,
    padding: 14,
    marginBottom: 10,
    borderLeftWidth: 3,
    borderLeftColor: colors.coral,
    ...shadows.card,
  },
  courseName: { color: colors.ink, fontSize: 16, fontWeight: "800" },
  meta: { color: colors.muted, fontSize: 13, marginTop: 4 },
  teacher: { color: colors.navy, fontSize: 12, fontWeight: "700", marginTop: 6 },
  actions: { flexDirection: "row", gap: 8, marginTop: 12 },
  primaryButton: {
    backgroundColor: colors.navy,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  primaryText: { color: colors.paper, fontWeight: "800" },
  secondaryButton: {
    backgroundColor: colors.redSoft,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  secondaryText: { color: colors.red, fontWeight: "800" },
  enrollButton: {
    alignItems: "center",
    backgroundColor: colors.navy,
    borderRadius: radii.md,
    marginTop: 12,
    paddingVertical: 11,
  },
  enrollDisabled: { backgroundColor: colors.muted },
  enrollText: { color: colors.paper, fontWeight: "800" },
  pressed: { opacity: 0.7 },
  error: { color: colors.red, textAlign: "center" },
  retry: {
    backgroundColor: colors.navy,
    borderRadius: radii.md,
    paddingHorizontal: 18,
    paddingVertical: 12,
    marginTop: 16,
  },
  retryText: { color: colors.paper, fontWeight: "800" },
});
