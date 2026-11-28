import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { api } from "../api/client";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { colors, radii } from "../theme";

export default function CourseDetailScreen({ route, navigation }) {
  const { courseId, courseName } = route.params;
  const [detail, setDetail] = useState(null);
  const [teachersCatalog, setTeachersCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busyTeacherId, setBusyTeacherId] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const loadDetail = useCallback(async () => {
    setError("");
    try {
      const storedUser = await AsyncStorage.getItem("authUser");
      const role = storedUser ? JSON.parse(storedUser)?.role : null;
      const admin = role === "admin";
      setIsAdmin(admin);
      const [courseDetail, teacherList] = await Promise.all([
        api.getCourseDetail(courseId),
        admin ? api.getTeachers() : Promise.resolve({ teachers: [] }),
      ]);
      setDetail(courseDetail);
      setTeachersCatalog(teacherList.teachers || []);
      navigation.setOptions({
        title: courseDetail.course?.course_name || courseName || "Course",
      });
    } catch (loadError) {
      setError(loadError.message || "Unable to load course details.");
    } finally {
      setLoading(false);
    }
  }, [courseId, courseName, navigation]);

  useEffect(() => {
    navigation.setOptions({ title: courseName || "Course" });
    loadDetail();
  }, [loadDetail, courseName, navigation]);

  const assignedIds = new Set(
    (detail?.teachers || []).map((teacher) => teacher.user_id),
  );
  const availableTeachers = teachersCatalog.filter(
    (teacher) => !assignedIds.has(teacher.user_id),
  );

  const handleAllocate = async (teacher) => {
    setBusyTeacherId(teacher.user_id);
    try {
      await api.assignCourseTeacher(courseId, teacher.user_id, "allocate");
      setPickerOpen(false);
      await loadDetail();
    } catch (assignError) {
      Alert.alert("Unable to allocate teacher", assignError.message);
    } finally {
      setBusyTeacherId(null);
    }
  };

  const handleDeallocate = (teacher) => {
    Alert.alert(
      "Remove teacher",
      `Remove ${teacher.first_name} ${teacher.last_name} from this course?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            setBusyTeacherId(teacher.user_id);
            try {
              await api.assignCourseTeacher(
                courseId,
                teacher.user_id,
                "deallocate",
              );
              await loadDetail();
            } catch (assignError) {
              Alert.alert("Unable to remove teacher", assignError.message);
            } finally {
              setBusyTeacherId(null);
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

  if (error || !detail?.course) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error || "Course not found."}</Text>
        <Pressable style={styles.retry} onPress={loadDetail}>
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  const course = detail.course;
  const teachers = detail.teachers || [];
  const students = detail.students || [];

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>COURSE DETAILS</Text>
        <Text style={styles.title}>{course.course_name}</Text>
        <Text style={styles.subtitle}>
          {[course.subject, course.term].filter(Boolean).join(" · ") ||
            "Current term"}
        </Text>
        <View style={styles.kpiRow}>
          <View style={styles.kpi}>
            <Text style={styles.kpiLabel}>Teachers</Text>
            <Text style={styles.kpiValue}>{teachers.length}</Text>
          </View>
          <View style={styles.kpi}>
            <Text style={styles.kpiLabel}>Students</Text>
            <Text style={styles.kpiValue}>{students.length}</Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Assigned teachers</Text>
          {isAdmin && (
            <Pressable
              style={styles.allocateButton}
              onPress={() => setPickerOpen(true)}
            >
              <Text style={styles.allocateButtonText}>Allocate</Text>
            </Pressable>
          )}
        </View>
        {teachers.length === 0 && (
          <Text style={styles.empty}>
            No teacher is assigned to this course yet.
          </Text>
        )}
        {teachers.map((teacher) => (
          <View style={styles.personCard} key={teacher.user_id}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {`${teacher.first_name?.[0] || ""}${teacher.last_name?.[0] || ""}`}
              </Text>
            </View>
            <View style={styles.personCopy}>
              <Text style={styles.personName}>
                {teacher.first_name} {teacher.last_name}
              </Text>
              <Text style={styles.personMeta}>{teacher.email}</Text>
            </View>
            {isAdmin && (
              <Pressable
                style={styles.removeButton}
                disabled={busyTeacherId === teacher.user_id}
                onPress={() => handleDeallocate(teacher)}
              >
                <Text style={styles.removeText}>Remove</Text>
              </Pressable>
            )}
          </View>
        ))}

        <Text style={styles.section}>Enrolled students</Text>
        {students.length === 0 && (
          <Text style={styles.empty}>
            No students are enrolled in this course.
          </Text>
        )}
        {students.map((student) => (
          <Pressable
            key={student.student_id}
            style={({ pressed }) => [
              styles.personCard,
              student.at_risk && styles.atRisk,
              pressed && styles.pressed,
            ]}
            onPress={() =>
              navigation.navigate("StudentDetail", {
                studentId: student.student_id,
                courseId,
                studentName: `${student.first_name} ${student.last_name}`,
              })
            }
          >
            <View style={[styles.avatar, styles.studentAvatar]}>
              <Text style={[styles.avatarText, styles.studentAvatarText]}>
                {`${student.first_name?.[0] || ""}${student.last_name?.[0] || ""}`}
              </Text>
            </View>
            <View style={styles.personCopy}>
              <Text style={styles.personName}>
                {student.first_name} {student.last_name}
              </Text>
              <Text style={styles.personMeta}>
                Score {student.avg_score_pct ?? "—"}% · Attendance{" "}
                {student.attendance_pct ?? "—"}%
              </Text>
            </View>
            {student.at_risk ? (
              <Text style={styles.riskBadge}>At risk</Text>
            ) : (
              <Text style={styles.chevron}>›</Text>
            )}
          </Pressable>
        ))}
      </ScrollView>

      <Modal
        visible={pickerOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setPickerOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Allocate a teacher</Text>
            <Text style={styles.modalSubtitle}>
              Choose a teacher to assign to this course.
            </Text>
            <FlatList
              data={availableTeachers}
              keyExtractor={(item) => String(item.user_id)}
              ListEmptyComponent={
                <Text style={styles.empty}>
                  All teachers are already assigned, or none exist yet.
                </Text>
              }
              renderItem={({ item }) => (
                <Pressable
                  style={styles.pickerRow}
                  disabled={busyTeacherId === item.user_id}
                  onPress={() => handleAllocate(item)}
                >
                  <View style={styles.personCopy}>
                    <Text style={styles.personName}>
                      {item.first_name} {item.last_name}
                    </Text>
                    <Text style={styles.personMeta}>{item.email}</Text>
                  </View>
                  <Text style={styles.allocateText}>Add</Text>
                </Pressable>
              )}
            />
            <Pressable
              style={styles.closeModal}
              onPress={() => setPickerOpen(false)}
            >
              <Text style={styles.closeModalText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: colors.canvas,
  },
  content: { padding: 20, paddingBottom: 40 },
  eyebrow: {
    color: colors.blue,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.4,
  },
  title: { color: colors.ink, fontSize: 28, fontWeight: "800", marginTop: 8 },
  subtitle: {
    color: colors.muted,
    fontSize: 14,
    marginTop: 6,
    marginBottom: 18,
  },
  kpiRow: { flexDirection: "row", gap: 10, marginBottom: 8 },
  kpi: {
    flex: 1,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.card,
    padding: 14,
  },
  kpiLabel: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  kpiValue: {
    color: colors.ink,
    fontSize: 26,
    fontWeight: "800",
    marginTop: 6,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 22,
    marginBottom: 10,
  },
  sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: "800" },
  section: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "800",
    marginTop: 22,
    marginBottom: 10,
  },
  allocateButton: {
    backgroundColor: colors.navy,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginTop: 12,
  },
  allocateButtonText: { color: colors.paper, fontSize: 13, fontWeight: "800" },
  allocateText: { color: colors.navy, fontSize: 13, fontWeight: "800" },
  empty: { color: colors.muted, fontSize: 13, lineHeight: 20, marginBottom: 8 },
  personCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.card,
    padding: 12,
    marginBottom: 8,
  },
  atRisk: { borderLeftWidth: 4, borderLeftColor: colors.red },
  pressed: { opacity: 0.7 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.blueSoft,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  avatarText: { color: colors.blue, fontSize: 12, fontWeight: "800" },
  studentAvatar: { backgroundColor: colors.redSoft },
  studentAvatarText: { color: colors.red },
  personCopy: { flex: 1 },
  personName: { color: colors.ink, fontSize: 15, fontWeight: "800" },
  personMeta: { color: colors.muted, fontSize: 12, marginTop: 3 },
  removeButton: { paddingHorizontal: 8, paddingVertical: 6 },
  removeText: { color: colors.red, fontSize: 12, fontWeight: "800" },
  riskBadge: {
    backgroundColor: colors.coral,
    color: colors.paper,
    fontSize: 11,
    fontWeight: "800",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
    overflow: "hidden",
  },
  chevron: { color: colors.blue, fontSize: 26, fontWeight: "300" },
  retry: {
    backgroundColor: colors.navy,
    borderRadius: radii.control,
    paddingHorizontal: 18,
    paddingVertical: 12,
    marginTop: 16,
  },
  retryText: { color: colors.paper, fontWeight: "800" },
  error: { color: colors.red, textAlign: "center" },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(24, 36, 93, 0.35)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: colors.paper,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: "72%",
  },
  modalTitle: { color: colors.ink, fontSize: 20, fontWeight: "800" },
  modalSubtitle: {
    color: colors.muted,
    fontSize: 13,
    marginTop: 4,
    marginBottom: 14,
  },
  pickerRow: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingVertical: 12,
  },
  closeModal: {
    alignItems: "center",
    backgroundColor: colors.blueSoft,
    borderRadius: radii.control,
    marginTop: 12,
    paddingVertical: 12,
  },
  closeModalText: { color: colors.navy, fontWeight: "800" },
});
