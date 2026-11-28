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
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { api } from "../api/client";
import { colors, radii, shadows } from "../theme";

const ROLE_LABELS = {
  student: "Student",
  teacher: "Teacher",
  admin: "Administrator",
};

const ROLE_COPY = {
  student: "Your enrolled courses and account details.",
  teacher: "Your teaching assignment and signed-in account.",
  admin: "Institution access for staffing, courses, and alerts.",
};

export default function ProfileScreen({ navigation }) {
  const [user, setUser] = useState(null);
  const [courses, setCourses] = useState([]);
  const [backendOk, setBackendOk] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      const storedUser = await AsyncStorage.getItem("authUser");
      const loadedUser = storedUser ? JSON.parse(storedUser) : null;
      setUser(loadedUser);
      const [{ courses: loadedCourses = [] }, health] = await Promise.all([
        api.getCourses().catch(() => ({ courses: [] })),
        api
          .checkBackend()
          .then(() => true)
          .catch(() => false),
      ]);
      setCourses(loadedCourses);
      setBackendOk(health);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile]),
  );

  const logOut = () => {
    Alert.alert(
      "Log out",
      "You will need to sign in again to view dashboards.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Log out",
          style: "destructive",
          onPress: async () => {
            await AsyncStorage.multiRemove(["authToken", "authUser"]);
            let current = navigation;
            let parent = navigation.getParent();
            while (parent) {
              current = parent;
              parent = current.getParent();
            }
            current.replace("Login");
          },
        },
      ],
    );
  };

  const initials =
    `${user?.first_name?.[0] || ""}${user?.last_name?.[0] || ""}`.toUpperCase();
  const role = user?.role || "student";
  const visibleCourses = courses.slice(0, 5);

  if (loading && !user) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.blue} />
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
            loadProfile();
          }}
          tintColor={colors.blue}
        />
      }
    >
      <Text style={styles.eyebrow}>PROFILE</Text>
      <Text style={styles.title}>Your account</Text>
      <Text style={styles.subtitle}>
        {ROLE_COPY[role] || ROLE_COPY.student}
      </Text>

      <View style={styles.hero}>
        <Svg
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          viewBox="0 0 400 160"
          preserveAspectRatio="none"
        >
          <Defs>
            <LinearGradient id="profileHero" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={colors.ink} />
              <Stop offset="0.6" stopColor={colors.navy} />
              <Stop offset="1" stopColor={colors.blue} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="400" height="160" rx="20" fill="url(#profileHero)" />
        </Svg>
        <View pointerEvents="none" style={styles.heroGlow} />
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials || "LA"}</Text>
        </View>
        <View style={styles.profileCopy}>
          <Text style={styles.name} numberOfLines={1}>
            {user ? `${user.first_name} ${user.last_name}` : "Account"}
          </Text>
          <Text style={styles.email} numberOfLines={1}>
            {user?.email || "Account details unavailable"}
          </Text>
          <Text style={styles.role}>{ROLE_LABELS[role] || role}</Text>
        </View>
      </View>

      <View style={styles.kpiRow}>
        <View style={styles.kpi}>
          <Text style={styles.kpiLabel}>
            {role === "admin"
              ? "Visible courses"
              : role === "teacher"
                ? "Assigned courses"
                : "Enrolled courses"}
          </Text>
          <Text style={styles.kpiValue}>{courses.length}</Text>
        </View>
        <View style={styles.kpi}>
          <Text style={styles.kpiLabel}>Server</Text>
          <Text
            style={[styles.kpiValue, backendOk === false && styles.kpiWarn]}
          >
            {backendOk == null ? "—" : backendOk ? "Online" : "Offline"}
          </Text>
        </View>
        {role === "student" && (
          <View style={styles.kpi}>
            <Text style={styles.kpiLabel}>Course slots</Text>
            <Text style={styles.kpiValue}>{courses.length}/6</Text>
          </View>
        )}
      </View>

      <Text style={styles.section}>Account</Text>
      <InfoRow label="Email" value={user?.email || "—"} />
      <InfoRow label="Role" value={ROLE_LABELS[role] || role} />
      <InfoRow
        label="User ID"
        value={user?.user_id != null ? `#${user.user_id}` : "—"}
      />

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionInline}>
          {role === "student"
            ? "Your courses"
            : role === "teacher"
              ? "Your classes"
              : "Course access"}
        </Text>
        {courses.length > 5 && (
          <Pressable onPress={() => navigation.navigate("Courses")}>
            <Text style={styles.link}>See all</Text>
          </Pressable>
        )}
      </View>
      {visibleCourses.length === 0 && (
        <Text style={styles.empty}>
          No courses are linked to this account yet.
        </Text>
      )}
      {visibleCourses.map((course) => (
        <Pressable
          key={course.course_id}
          style={({ pressed }) => [styles.courseRow, pressed && styles.pressed]}
          onPress={() => openCourse(navigation, role, course, user)}
        >
          <View style={styles.courseMark}>
            <Text style={styles.courseMarkText}>
              {course.subject?.slice(0, 2).toUpperCase() || "CL"}
            </Text>
          </View>
          <View style={styles.rowCopy}>
            <Text style={styles.courseName}>{course.course_name}</Text>
            <Text style={styles.meta}>
              {course.subject || "General"} · {course.term || "Current term"}
            </Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
      ))}

      {role === "student" && (
        <Text style={styles.courseLimit}>
          You can keep up to 6 active courses at a time.
        </Text>
      )}

      {role !== "student" && (
        <>
          <Text style={styles.section}>Shortcuts</Text>
          {role === "admin" && (
            <Shortcut
              title="Institution overview"
              onPress={() => navigation.navigate("Admin")}
            />
          )}
          {role === "teacher" && (
            <Shortcut
              title="Class overview"
              onPress={() => navigation.navigate("Home")}
            />
          )}
          <Shortcut
            title="Class comparison"
            onPress={() => navigation.navigate("ClassInsights")}
          />
          <Shortcut
            title="Alerts"
            onPress={() => navigation.navigate("Alerts")}
          />
        </>
      )}
      {role === "student" && (
        <>
          <Text style={styles.section}>Shortcuts</Text>
          <Shortcut title="Home" onPress={() => navigation.navigate("Home")} />
          <Shortcut
            title="My analytics"
            onPress={() => navigation.navigate("Analytics")}
          />
        </>
      )}

      <Pressable style={styles.logout} onPress={logOut}>
        <Text style={styles.logoutText}>Log out</Text>
      </Pressable>
    </ScrollView>
  );
}

function openCourse(navigation, role, course, user) {
  if (role === "student") {
    navigation.navigate("StudentDetail", {
      studentId: user?.user_id,
      courseId: course.course_id,
      studentName: "My Progress",
    });
    return;
  }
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

function InfoRow({ label, value }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function Shortcut({ title, onPress }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.shortcut, pressed && styles.pressed]}
      onPress={onPress}
    >
      <Text style={styles.shortcutTitle}>{title}</Text>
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
    backgroundColor: colors.canvas,
  },
  content: { padding: 20, paddingBottom: 40 },
  eyebrow: {
    color: colors.blue,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  title: { color: colors.ink, fontSize: 29, fontWeight: "800", marginTop: 8 },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 6 },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
    backgroundColor: colors.navy,
    borderRadius: radii.lg,
    marginTop: 22,
    padding: 20,
    ...shadows.raised,
  },
  heroGlow: {
    position: "absolute",
    width: 142,
    height: 142,
    top: -82,
    right: -42,
    borderRadius: 71,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  avatar: {
    alignItems: "center",
    backgroundColor: colors.cream,
    borderRadius: 30,
    height: 60,
    justifyContent: "center",
    width: 60,
    marginRight: 14,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.55)",
  },
  avatarText: { color: colors.ink, fontSize: 19, fontWeight: "800" },
  profileCopy: { flex: 1, minWidth: 0 },
  name: { color: colors.paper, fontSize: 18, fontWeight: "800" },
  email: { color: colors.blueSoft, fontSize: 12, marginTop: 4 },
  role: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(242,141,160,0.2)",
    borderRadius: radii.pill,
    color: colors.paper,
    fontSize: 11,
    fontWeight: "800",
    marginTop: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    overflow: "hidden",
  },
  kpiRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  kpi: {
    flex: 1,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.md,
    padding: 14,
  },
  kpiLabel: { color: colors.muted, fontSize: 11, fontWeight: "700" },
  kpiValue: {
    color: colors.ink,
    fontSize: 22,
    fontWeight: "800",
    marginTop: 8,
  },
  kpiWarn: { color: colors.red },
  section: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "800",
    marginTop: 26,
    marginBottom: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 26,
    marginBottom: 10,
  },
  sectionInline: { color: colors.ink, fontSize: 18, fontWeight: "800" },
  link: { color: colors.blue, fontSize: 13, fontWeight: "800" },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 8,
  },
  infoLabel: { color: colors.muted, fontSize: 13, fontWeight: "700" },
  infoValue: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "800",
    marginLeft: 12,
    flexShrink: 1,
    textAlign: "right",
  },
  empty: { color: colors.muted, fontSize: 13, marginBottom: 8 },
  courseLimit: { color: colors.muted, fontSize: 12, marginTop: 2 },
  courseRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.md,
    padding: 12,
    marginBottom: 8,
  },
  courseMark: {
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: colors.blueSoft,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  courseMarkText: { color: colors.blue, fontSize: 11, fontWeight: "800" },
  rowCopy: { flex: 1 },
  courseName: { color: colors.ink, fontSize: 15, fontWeight: "800" },
  meta: { color: colors.muted, fontSize: 12, marginTop: 3 },
  chevron: { color: colors.blue, fontSize: 24, fontWeight: "300" },
  shortcut: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 8,
  },
  shortcutTitle: { color: colors.ink, fontSize: 15, fontWeight: "800" },
  logout: {
    alignItems: "center",
    backgroundColor: colors.navy,
    borderRadius: radii.md,
    marginTop: 18,
    padding: 14,
  },
  logoutText: { color: colors.paper, fontWeight: "800" },
  pressed: { opacity: 0.7 },
});
