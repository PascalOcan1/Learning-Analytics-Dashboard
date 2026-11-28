import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../api/client";
import { colors, radii } from "../theme";

function openCourse(navigation, currentUser, item) {
  if (currentUser?.role === "student") {
    navigation.navigate("StudentDetail", {
      studentId: currentUser.user_id,
      courseId: item.course_id,
      studentName: "My Progress",
    });
    return;
  }
  if (currentUser?.role === "admin") {
    navigation.navigate("CourseDetail", {
      courseId: item.course_id,
      courseName: item.course_name,
    });
    return;
  }
  navigation.navigate("StudentList", {
    courseId: item.course_id,
    courseName: item.course_name,
  });
}

export default function CourseListScreen({ navigation }) {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [currentUser, setCurrentUser] = useState(null);

  const loadCourses = useCallback(async () => {
    setError("");
    try {
      const { courses } = await api.getCourses();
      setCourses(courses);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    AsyncStorage.getItem("authUser")
      .then((storedUser) => {
        if (storedUser) setCurrentUser(JSON.parse(storedUser));
        else setCurrentUser({});
      })
      .catch(() => setError("Unable to load your account details."));
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadCourses();
    }, [loadCourses]),
  );

  if (loading || !currentUser) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (error && courses.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={loadCourses}>
          <Text style={styles.retryText}>Try again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: colors.canvas }}
      data={courses}
      keyExtractor={(item) => String(item.course_id)}
      contentContainerStyle={styles.list}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadCourses();
          }}
        />
      }
      renderItem={({ item }) => (
        <TouchableOpacity
          style={styles.card}
          onPress={() => openCourse(navigation, currentUser, item)}
        >
          <Text style={styles.courseName}>{item.course_name}</Text>
          <Text style={styles.meta}>
            {item.subject} · {item.term}
          </Text>
          {currentUser?.role === "admin" && (
            <Text style={styles.adminMeta}>
              {item.teacher_names?.trim() || "No teacher assigned"}
              {item.student_count != null
                ? ` · ${item.student_count} students`
                : ""}
            </Text>
          )}
        </TouchableOpacity>
      )}
      ListEmptyComponent={<Text style={styles.empty}>No courses found.</Text>}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  list: { padding: 16 },
  card: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.card,
    padding: 16,
    marginBottom: 12,
  },
  courseName: { color: colors.ink, fontSize: 17, fontWeight: "800" },
  meta: { fontSize: 13, color: colors.muted, marginTop: 4 },
  adminMeta: {
    fontSize: 12,
    color: colors.navy,
    fontWeight: "700",
    marginTop: 8,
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
