import React, { useCallback, useEffect, useMemo, useState } from "react";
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
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { api } from "../api/client";
import { colors, radii, spacing, shadows } from "../theme";

// ---------- Pure helpers (unchanged logic, exported for tests) ----------
const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const avgOf = (items, field) => {
  const vals = items.map((i) => num(i[field])).filter((v) => v !== null);
  return vals.length
    ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length)
    : null;
};
const sumOf = (items, field) => {
  const vals = items.map((i) => num(i[field])).filter((v) => v !== null);
  return vals.length ? Math.round(vals.reduce((s, v) => s + v, 0)) : null;
};
const pct = (v) => (v === null || v === undefined ? "—" : `${v}%`);
const ratio = (n, d) => (d ? Math.round((n / d) * 100) : null);

function studentAverage(detail) {
  const vals = (detail?.scores || [])
    .map((s) => (Number(s.score) / Number(s.max_score)) * 100)
    .filter(Number.isFinite);
  return vals.length
    ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
    : null;
}

function studentAverageAcrossCourses(details) {
  return studentAverage({ scores: details.flatMap((d) => d.scores || []) });
}

function aggregateAttendance(details) {
  const vals = details
    .map((d) => num(d.summary?.attendance_pct))
    .filter((v) => v !== null);
  return vals.length
    ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
    : null;
}

function submissionRateFromDetails(details, types) {
  const groups = details
    .flatMap((d) => d.assessment_groups || [])
    .filter((g) => types.includes(String(g.type || "").toLowerCase()));
  const submitted = groups.reduce((s, g) => s + Number(g.submitted || 0), 0);
  const total = groups.reduce((s, g) => s + Number(g.total || 0), 0);
  return ratio(submitted, total);
}

// ---------- Screen ----------
export default function OverviewScreen({ navigation, role }) {
  const [state, setState] = useState({
    user: null,
    courses: [],
    courseData: [],
    studentDetail: null,
    studentDetails: [],
    loading: true,
    refreshing: false,
    error: "",
  });

  const loadOverview = useCallback(async () => {
    setState((s) => ({ ...s, error: "" }));
    try {
      const stored = await AsyncStorage.getItem("authUser");
      const user = stored ? JSON.parse(stored) : null;
      const { courses = [] } = await api.getCourses();

      if ((role || user?.role) === "student") {
        const details = await Promise.all(
          courses.map((c) => api.getStudentDetail(user.user_id, c.course_id)),
        );
        setState((s) => ({
          ...s,
          user,
          courses,
          studentDetails: details,
          studentDetail: details[0] || { scores: [], skills: [] },
          loading: false,
          refreshing: false,
        }));
      } else {
        const courseData = await Promise.all(
          courses.map(async (course) => {
            try {
              const res = await api.getCourseStudents(course.course_id);
              return { course, students: res.students || [] };
            } catch {
              return { course, students: [] };
            }
          }),
        );
        setState((s) => ({
          ...s,
          user,
          courses,
          courseData,
          loading: false,
          refreshing: false,
        }));
      }
    } catch (err) {
      setState((s) => ({
        ...s,
        error: err.message || "Unable to load the overview.",
        loading: false,
        refreshing: false,
      }));
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const onRefresh = useCallback(() => {
    setState((s) => ({ ...s, refreshing: true }));
    loadOverview();
  }, [loadOverview]);

  const retry = useCallback(() => {
    setState((s) => ({ ...s, loading: true }));
    loadOverview();
  }, [loadOverview]);

  const {
    user,
    courses,
    courseData,
    studentDetail,
    studentDetails,
    loading,
    refreshing,
    error,
  } = state;
  const isStudent = (role || user?.role) === "student";

  // ---------- Memoized derived data ----------
  const derived = useMemo(() => {
    if (isStudent) {
      const allSkills = studentDetails.flatMap((d) => d.skills || []);
      const avg = studentAverageAcrossCourses(studentDetails);
      const attendance = aggregateAttendance(studentDetails);
      const assignmentRate = submissionRateFromDetails(studentDetails, [
        "assignment",
        "project",
      ]);
      const topicMastery = avgOf(allSkills, "mastery_pct");
      const assessmentCount = studentDetails.reduce(
        (t, d) => t + (d.scores?.length || 0),
        0,
      );
      return {
        average: avg,
        attendance,
        assignmentRate,
        topicMastery,
        allSkills,
        assessmentCount,
        students: [],
        atRisk: [],
        academic: null,
        learningMinutes: null,
        courseAverages: [],
      };
    }

    const allStudents = courseData.flatMap(({ students }) => students);
    const students = Array.from(
      new Map(allStudents.map((s) => [s.student_id, s])).values(),
    );
    const scores = students
      .map((s) => num(s.avg_score_pct))
      .filter((v) => v !== null);
    const average = avgOf(students, "avg_score_pct");
    const attendance = avgOf(students, "attendance_pct");
    const academic = {
      average,
      highest: scores.length ? Math.max(...scores) : null,
      lowest: scores.length ? Math.min(...scores) : null,
      passRate: ratio(scores.filter((s) => s >= 60).length, scores.length),
      failureRate: ratio(scores.filter((s) => s < 60).length, scores.length),
    };
    const atRisk = students
      .filter((s) => s.at_risk)
      .sort(
        (a, b) => Number(a.avg_score_pct || 0) - Number(b.avg_score_pct || 0),
      );
    return {
      average,
      attendance,
      assignmentRate: null,
      topicMastery: null,
      allSkills: [],
      assessmentCount: 0,
      students,
      atRisk,
      academic,
      learningMinutes: sumOf(students, "engagement_minutes"),
      courseAverages: courseData.map(
        ({ students: g }) => avgOf(g, "avg_score_pct") || 0,
      ),
    };
  }, [isStudent, studentDetails, courseData]);

  // ---------- Early states ----------
  if (loading) return <LoadingSkeleton />;

  if (error && courses.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorTitle}>Overview unavailable</Text>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable
          style={styles.retryButton}
          onPress={retry}
          accessibilityRole="button"
          accessibilityLabel="Try loading the overview again"
        >
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.blue}
            colors={[colors.blue]}
          />
        }
      >
        <DashboardHero
          title={
            isStudent
              ? `Welcome back${user?.first_name ? `, ${user.first_name}` : ""}`
              : "Dashboard overview"
          }
          subtitle={
            isStudent
              ? "Your learning, in focus."
              : "Performance, participation, and support at a glance."
          }
          score={derived.average}
          isStudent={isStudent}
        />

        <View style={styles.kpiGrid}>
          <Kpi
            label={isStudent ? "Overall score" : "Active courses"}
            value={isStudent ? pct(derived.average) : courses.length}
            accent="blue"
          />
          <Kpi
            label={isStudent ? "Assessments" : "Learners"}
            value={
              isStudent ? derived.assessmentCount : derived.students.length
            }
            accent="ink"
          />
          {isStudent && (
            <Kpi
              label="Course slots"
              value={`${courses.length}/6`}
              accent="coral"
            />
          )}
          <Kpi
            label={isStudent ? "Attendance" : "Average score"}
            value={pct(isStudent ? derived.attendance : derived.average)}
            accent="green"
          />
          <Kpi
            label={isStudent ? "Assignments" : "Attendance"}
            value={
              isStudent
                ? derived.assignmentRate !== null
                  ? `${derived.assignmentRate}%`
                  : "—"
                : derived.attendance === null
                  ? "—"
                  : `${derived.attendance}%`
            }
            accent="amber"
          />
        </View>

        {isStudent ? (
          <>
            <StudentHomeFocus
              skills={derived.allSkills}
              topicMastery={derived.topicMastery}
              onOpenDetails={() =>
                courses[0] &&
                navigation.navigate("StudentDetail", {
                  studentId: user?.user_id,
                  courseId: courses[0].course_id,
                  studentName: "My Progress",
                })
              }
            />
            <StudentProgress
              detail={studentDetail}
              course={courses[0]}
              userId={user?.user_id}
              navigation={navigation}
            />
          </>
        ) : (
          <>
            <KpiGroup
              title="Student metrics"
              metrics={[
                ["Total students", derived.students.length],
                ["Active students", derived.students.length],
                ["Inactive students", "—"],
                ["New students", "—"],
                ["At-risk students", derived.atRisk.length],
              ]}
            />
            <KpiGroup
              title="Academic metrics"
              metrics={[
                ["Average score", pct(derived.academic.average)],
                ["Highest score", pct(derived.academic.highest)],
                ["Lowest score", pct(derived.academic.lowest)],
                ["Pass rate", pct(derived.academic.passRate)],
                ["Failure rate", pct(derived.academic.failureRate)],
                ["Average GPA", "—"],
                ["Assignment completion", "—"],
                ["Quiz completion", "—"],
              ]}
            />
            <KpiGroup
              title="Engagement metrics"
              metrics={[
                ["Attendance rate", pct(derived.attendance)],
                ["LMS login frequency", "—"],
                [
                  "Time spent learning",
                  derived.learningMinutes === null
                    ? "—"
                    : `${derived.learningMinutes} min`,
                ],
                ["Assignment submissions", "—"],
                [
                  "Course activity",
                  courses.length ? `${courses.length} courses` : "—",
                ],
              ]}
            />

            <Heading
              title="Performance pulse"
              action="Compare classes"
              onPress={() => navigation.navigate("ClassInsights")}
            />
            <View style={styles.pulseCard}>
              <View style={styles.pulseTop}>
                <View>
                  <Text style={styles.kickerLight}>COHORT AVERAGE</Text>
                  <Text style={styles.pulseValue}>
                    {derived.average === null ? "—" : `${derived.average}%`}
                  </Text>
                </View>
                <Text style={styles.pulseBadge}>
                  {derived.attendance === null
                    ? "No attendance"
                    : `${derived.attendance}% attendance`}
                </Text>
              </View>
              <Text style={styles.darkText}>
                Current average across {derived.students.length} active
                learners.
              </Text>
              <MiniBars values={derived.courseAverages} />
            </View>

            <Heading
              title="Priority support"
              action="View alerts"
              onPress={() => navigation.navigate("Alerts")}
            />
            <Pressable
              style={({ pressed }) => [
                styles.riskBanner,
                pressed && styles.pressed,
              ]}
              onPress={() => navigation.navigate("Alerts")}
              accessibilityRole="button"
            >
              <View style={styles.riskBadge}>
                <Text style={styles.riskNumber}>{derived.atRisk.length}</Text>
              </View>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>
                  {derived.atRisk.length
                    ? "Learners need attention"
                    : "No learners flagged"}
                </Text>
                <Text style={styles.rowMeta}>
                  {derived.atRisk.length
                    ? "Review score or attendance signals before the next class."
                    : "Your current cohort is above the configured risk thresholds."}
                </Text>
              </View>
              <Text style={styles.arrow}>›</Text>
            </Pressable>

            <Heading
              title="Class performance"
              action="All classes"
              onPress={() => navigation.navigate("ClassInsights")}
            />
            {courseData.slice(0, 4).map(({ course, students }) => (
              <CourseRow
                key={course.course_id}
                course={course}
                students={students}
                onPress={() =>
                  navigation.navigate("StudentList", {
                    courseId: course.course_id,
                    courseName: course.course_name,
                  })
                }
              />
            ))}
            {!courseData.length && (
              <Empty text="No class activity is available yet." />
            )}

            <Heading
              title="Students to check in on"
              action="View all alerts"
              onPress={() => navigation.navigate("Alerts")}
            />
            {derived.atRisk.slice(0, 5).map((student) => (
              <StudentRow
                key={student.student_id}
                student={student}
                onPress={() => navigation.navigate("Alerts")}
              />
            ))}
            {!derived.atRisk.length && (
              <Empty text="No students require immediate follow-up." />
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

// ---------- Subcomponents ----------
function LoadingSkeleton() {
  return (
    <View style={styles.screen}>
      <View style={styles.content}>
        <View style={[styles.skeleton, { width: 120, height: 12 }]} />
        <View
          style={[styles.skeleton, { width: "70%", height: 32, marginTop: 12 }]}
        />
        <View
          style={[styles.skeleton, { width: "90%", height: 16, marginTop: 10 }]}
        />
        <View style={styles.kpiGrid}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={[styles.kpi, styles.skeletonCard]}>
              <View style={[styles.skeleton, { width: "60%", height: 12 }]} />
              <View
                style={[
                  styles.skeleton,
                  { width: "40%", height: 24, marginTop: 18 },
                ]}
              />
            </View>
          ))}
        </View>
        <ActivityIndicator
          color={colors.blue}
          style={{ marginTop: spacing.xl }}
        />
      </View>
    </View>
  );
}

function Kpi({ label, value, accent }) {
  return (
    <View
      style={[styles.kpi, styles[`kpi${accent}`]]}
      accessibilityRole="summary"
    >
      <Text style={styles.kpiLabel}>{label}</Text>
      <Text style={styles.kpiValue}>{value}</Text>
    </View>
  );
}

function DashboardHero({ title, subtitle, score, isStudent }) {
  const progress = Math.max(0, Math.min(100, Number(score) || 0));
  const circumference = 2 * Math.PI * 34;

  return (
    <View style={styles.hero}>
      <Svg
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        viewBox="0 0 400 220"
        preserveAspectRatio="none"
      >
        <Defs>
          <LinearGradient id="overviewHero" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.coral} />
            <Stop offset="0.6" stopColor={colors.navy} />
            <Stop offset="1" stopColor={colors.blue} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="400" height="220" rx="24" fill="url(#overviewHero)" />
      </Svg>
      <View style={styles.heroOrb} />
      <View style={styles.heroTopline}>
        <View style={styles.heroCopy}>
          <Text style={styles.heroEyebrow}>EDUANALYTICS · OVERVIEW</Text>
          <Text style={styles.heroTitle} numberOfLines={2}>{title}</Text>
          <Text style={styles.heroSubtitle}>{subtitle}</Text>
        </View>
        <View style={styles.scoreRing} accessibilityRole="summary">
          <Svg width={76} height={76} viewBox="0 0 76 76">
            <Circle
              cx="38"
              cy="38"
              r="34"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.2"
              strokeWidth="4"
            />
            <Circle
              cx="38"
              cy="38"
              r="34"
              fill="none"
              stroke={colors.coral}
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={`${circumference} ${circumference}`}
              strokeDashoffset={circumference * (1 - progress / 100)}
              rotation="-90"
              origin="38, 38"
            />
          </Svg>
          <View style={styles.scoreCenter}>
            <Text style={styles.scoreRingValue}>
              {score === null ? "—" : `${score}%`}
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.heroFoot}>
        <View style={styles.liveDot} />
        <Text style={styles.heroFootText}>
          {isStudent ? "OVERALL SCORE" : "CLASS AVERAGE"}
        </Text>
        <Text style={styles.heroFootHint}>Updated with your latest records</Text>
      </View>
    </View>
  );
}

function KpiGroup({ title, metrics }) {
  return (
    <View style={styles.metricGroup}>
      <Text style={styles.metricGroupTitle}>{title}</Text>
      <View style={styles.metricGrid}>
        {metrics.map(([label, value]) => (
          <View style={styles.metric} key={label}>
            <Text style={styles.metricLabel}>{label}</Text>
            <Text style={styles.metricValue}>{value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Heading({ title, action, onPress }) {
  return (
    <View style={styles.heading}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Pressable
        hitSlop={8}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={action}
      >
        <Text style={styles.link}>{action}</Text>
      </Pressable>
    </View>
  );
}

function MiniBars({ values }) {
  const bars = values.length ? values.slice(0, 8) : [0, 0, 0, 0, 0];
  return (
    <View style={styles.chart}>
      {bars.map((value, index) => (
        <View key={`${index}-${value}`} style={styles.barTrack}>
          <View
            style={[
              styles.bar,
              { height: `${Math.max(8, Math.min(100, value))}%` },
            ]}
          />
        </View>
      ))}
    </View>
  );
}

function CourseRow({ course, students, onPress }) {
  const score = avgOf(students, "avg_score_pct");
  const risk = students.filter((s) => s.at_risk).length;
  return (
    <Pressable
      style={({ pressed }) => [styles.courseRow, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <View style={styles.courseMark}>
        <Text style={styles.courseMarkText}>
          {course.subject?.slice(0, 2).toUpperCase() || "CL"}
        </Text>
      </View>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>{course.course_name}</Text>
        <Text style={styles.rowMeta}>
          {students.length} learners · {course.term || "Current term"}
        </Text>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${score || 0}%` }]} />
        </View>
      </View>
      <View style={styles.rowValue}>
        <Text style={styles.score}>{score === null ? "—" : `${score}%`}</Text>
        <Text style={[styles.riskMeta, risk > 0 && styles.riskActive]}>
          {risk} at risk
        </Text>
      </View>
    </Pressable>
  );
}

function StudentRow({ student, onPress }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.studentRow, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${student.first_name} ${student.last_name}`}
    >
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>
          {`${student.first_name?.[0] || ""}${student.last_name?.[0] || ""}`}
        </Text>
      </View>
      <View style={styles.rowCopy}>
        <Text style={styles.rowTitle}>
          {student.first_name} {student.last_name}
        </Text>
        <Text style={styles.rowMeta}>
          Score {student.avg_score_pct ?? "—"}% · Attendance{" "}
          {student.attendance_pct ?? "—"}%
        </Text>
      </View>
      <Text style={styles.arrow}>›</Text>
    </Pressable>
  );
}

function StudentProgress({ detail, course, userId, navigation }) {
  const scores = detail?.scores || [];
  const latest = scores[scores.length - 1];
  const skills = detail?.skills || [];
  const latestPct = latest
    ? Math.round((Number(latest.score) / Number(latest.max_score)) * 100)
    : null;

  return (
    <>
      <Heading
        title="Progress"
        action="Open details"
        onPress={() =>
          course &&
          navigation.navigate("StudentDetail", {
            studentId: userId,
            courseId: course.course_id,
            studentName: "My Progress",
          })
        }
      />
      <View style={styles.progressCard}>
        <View style={styles.progressTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.kicker}>LATEST ASSESSMENT</Text>
            <Text style={styles.progressValue}>
              {latestPct === null ? "—" : `${latestPct}%`}
            </Text>
            <Text style={styles.cardText}>
              {latest?.title || "No assessment submitted yet"}
            </Text>
          </View>
          <View style={styles.skillBadge}>
            <Text style={styles.skillNumber}>{skills.length}</Text>
            <Text style={styles.skillLabel}>skills</Text>
          </View>
        </View>
        <Text style={styles.cardText}>
          {scores.length
            ? `${scores.length} assessments recorded in ${course?.course_name || "your course"}.`
            : "Complete your first assessment to start building your progress history."}
        </Text>
        {skills.slice(0, 3).map((skill) => (
          <View style={styles.skillRow} key={skill.objective}>
            <Text style={styles.rowMeta} numberOfLines={1}>
              {skill.subject_area || skill.objective}
            </Text>
            <Text style={styles.score}>{skill.mastery_pct ?? "—"}%</Text>
          </View>
        ))}
      </View>
    </>
  );
}

function StudentHomeFocus({ skills, topicMastery, onOpenDetails }) {
  const weakSkills = useMemo(
    () =>
      [...skills]
        .sort((a, b) => Number(a.mastery_pct || 0) - Number(b.mastery_pct || 0))
        .slice(0, 3),
    [skills],
  );

  return (
    <>
      <View style={styles.studentProgressSummary}>
        <View>
          <Text style={styles.kickerLight}>LEARNING PROGRESS</Text>
          <Text style={styles.progressSummaryValue}>{pct(topicMastery)}</Text>
        </View>
        <Text style={styles.progressSummaryText}>
          {topicMastery === null
            ? "Build your first learning baseline."
            : "Average mastery across tracked topics."}
        </Text>
      </View>
      <Heading
        title="Areas needing attention"
        action="View details"
        onPress={onOpenDetails}
      />
      <View style={styles.attentionCard}>
        {weakSkills.length ? (
          weakSkills.map((skill) => (
            <View style={styles.attentionRow} key={skill.objective}>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>
                  {skill.subject_area || skill.objective}
                </Text>
                <Text style={styles.rowMeta}>
                  Review this topic and complete a practice activity.
                </Text>
              </View>
              <Text style={styles.attentionValue}>
                {pct(num(skill.mastery_pct))}
              </Text>
            </View>
          ))
        ) : (
          <Text style={styles.rowMeta}>
            No topic-level learning data is available yet.
          </Text>
        )}
      </View>
    </>
  );
}

function Empty({ text }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.rowMeta}>{text}</Text>
    </View>
  );
}

// ---------- Styles ----------
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xxl,
    backgroundColor: colors.canvas,
  },
  content: { padding: spacing.xl, paddingBottom: spacing.xxl + 12 },
  header: { marginBottom: spacing.xl },
  eyebrow: {
    color: colors.blue,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.4,
    marginBottom: spacing.sm,
  },
  title: {
    color: colors.ink,
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 6,
  },


  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  hero: {
    minHeight: 204,
    justifyContent: "space-between",
    overflow: "hidden",
    position: "relative",
    borderRadius: 24,
    padding: spacing.xl,
    marginBottom: spacing.lg,
    backgroundColor: colors.navy,
    ...shadows.raised,
  },
  heroOrb: {
    position: "absolute",
    width: 174,
    height: 174,
    top: -82,
    right: -50,
    borderRadius: 87,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  heroTopline: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  heroCopy: { flex: 1, minWidth: 0, paddingRight: spacing.xs },
  heroEyebrow: {
    color: colors.blueSoft,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.2,
    marginBottom: spacing.sm,
  },
  heroTitle: {
    color: colors.paper,
    fontSize: 23,
    lineHeight: 29,
    fontWeight: "800",
  },
  heroSubtitle: {
    color: "#dbe4ff",
    fontSize: 12,
    lineHeight: 17,
    marginTop: spacing.xs,
  },
  scoreRing: {
    width: 76,
    height: 76,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  scoreCenter: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  scoreRingValue: {
    color: colors.paper,
    fontSize: 15,
    fontWeight: "800",
  },
  heroFoot: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.18)",
    paddingTop: spacing.md,
    marginTop: spacing.lg,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.coral,
    marginRight: spacing.sm,
  },
  heroFootText: {
    color: colors.paper,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  heroFootHint: {
    color: "#c9d4f1",
    fontSize: 9,
    marginLeft: "auto",
    textAlign: "right",
  },
  kpi: {
    flexGrow: 1,
    flexBasis: "47%",
    minHeight: 104,
    borderRadius: radii.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
    ...shadows.card,
  },
  kpiblue: { borderTopColor: colors.blue, borderTopWidth: 3, backgroundColor: "#f2f5ff" },
  kpiink: { borderTopColor: colors.ink, borderTopWidth: 3, backgroundColor: "#f3f2f8" },
  kpigreen: { borderTopColor: colors.green, borderTopWidth: 3, backgroundColor: colors.greenSoft },
  kpicoral: { borderTopColor: colors.coral, borderTopWidth: 3, backgroundColor: "#fff1ef" },
  kpiamber: { borderTopColor: colors.amber, borderTopWidth: 3, backgroundColor: colors.amberSoft },
  kpiLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  kpiValue: {
    color: colors.ink,
    fontSize: 30,
    fontWeight: "800",
    marginTop: spacing.md,
    letterSpacing: -0.5,
  },

  metricGroup: { marginTop: spacing.xxl },
  metricGroupTitle: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: "700",
    marginBottom: spacing.md,
  },
  metricGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  metric: {
    flexGrow: 1,
    flexBasis: "47%",
    minHeight: 76,
    justifyContent: "space-between",
    borderLeftWidth: 3,
    borderLeftColor: colors.blue,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.sm,
    padding: spacing.md,
  },
  metricLabel: { color: colors.muted, fontSize: 11, lineHeight: 15 },
  metricValue: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: "700",
    marginTop: spacing.sm,
  },

  heading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
  },
  sectionTitle: { color: colors.ink, fontSize: 19, fontWeight: "700" },
  link: { color: colors.blue, fontSize: 13, fontWeight: "700" },

  pulseCard: {
    backgroundColor: colors.navy,
    borderRadius: radii.lg,
    padding: spacing.xl,
    ...shadows.raised,
  },
  pulseTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  kicker: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.2,
  },
  kickerLight: {
    color: "#a9c4ed",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.2,
  },
  pulseValue: {
    color: colors.paper,
    fontSize: 38,
    fontWeight: "800",
    marginTop: 6,
    letterSpacing: -0.6,
  },
  pulseBadge: {
    color: "#d9e7ff",
    backgroundColor: "#203d67",
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 11,
    fontWeight: "700",
    overflow: "hidden",
  },
  darkText: { color: "#c6d4e8", fontSize: 13, marginTop: 6, lineHeight: 19 },
  chart: {
    flexDirection: "row",
    alignItems: "flex-end",
    height: 72,
    gap: 7,
    marginTop: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: "#526176",
  },
  barTrack: { flex: 1, height: "100%", justifyContent: "flex-end" },
  bar: {
    width: "100%",
    minHeight: 6,
    backgroundColor: "#79a8ff",
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },

  riskBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.cream,
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderLeftWidth: 4,
    borderLeftColor: colors.coral,
  },
  riskBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.coral,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  riskNumber: { color: "#fff", fontSize: 20, fontWeight: "800" },

  rowCopy: { flex: 1 },
  rowTitle: { color: colors.ink, fontSize: 15, fontWeight: "700" },
  rowMeta: { color: colors.muted, fontSize: 12, marginTop: 4, lineHeight: 17 },
  arrow: { color: colors.blue, fontSize: 28, fontWeight: "300", marginLeft: 8 },

  courseRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.card,
  },
  courseMark: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.blueSoft,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  courseMarkText: { color: colors.blue, fontSize: 12, fontWeight: "700" },
  progressTrack: {
    height: 6,
    backgroundColor: colors.line,
    borderRadius: 3,
    overflow: "hidden",
    marginTop: spacing.md,
  },
  progressFill: {
    height: "100%",
    backgroundColor: colors.blue,
    borderRadius: 3,
  },
  rowValue: { alignItems: "flex-end", marginLeft: spacing.md },
  score: { color: colors.ink, fontSize: 16, fontWeight: "700" },
  riskMeta: { color: colors.muted, fontSize: 10, marginTop: 4 },
  riskActive: { color: colors.red, fontWeight: "700" },

  studentRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
    ...shadows.card,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.redSoft,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  avatarText: { color: colors.red, fontSize: 13, fontWeight: "700" },

  progressCard: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: spacing.lg,
    ...shadows.card,
  },
  progressTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  progressValue: {
    color: colors.ink,
    fontSize: 38,
    fontWeight: "800",
    marginTop: 6,
    letterSpacing: -0.6,
  },
  skillBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.greenSoft,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: spacing.md,
  },
  skillNumber: { color: colors.green, fontSize: 20, fontWeight: "800" },
  skillLabel: { color: colors.green, fontSize: 10, fontWeight: "700" },
  cardText: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
  skillRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: spacing.sm,
    marginTop: spacing.sm,
  },

  studentProgressSummary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.navy,
    borderRadius: radii.lg,
    padding: spacing.xl,
    marginTop: spacing.xxl,
  },
  progressSummaryValue: {
    color: colors.paper,
    fontSize: 34,
    fontWeight: "800",
    marginTop: 4,
    letterSpacing: -0.6,
  },
  progressSummaryText: {
    color: colors.blueSoft,
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    marginLeft: spacing.lg,
    textAlign: "right",
  },
  attentionCard: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.lg,
    ...shadows.card,
  },
  attentionRow: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingVertical: spacing.md,
  },
  attentionValue: {
    color: colors.red,
    fontSize: 16,
    fontWeight: "800",
    marginLeft: spacing.md,
  },

  empty: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.md,
    backgroundColor: colors.paper,
    padding: spacing.lg,
  },
  pressed: { opacity: 0.7 },

  footer: {
    color: colors.muted,
    fontSize: 11,
    textAlign: "center",
    marginTop: spacing.xxl,
  },
  errorTitle: { color: colors.ink, fontSize: 18, fontWeight: "700" },
  errorText: {
    color: colors.muted,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
    marginTop: spacing.sm,
  },
  retryButton: {
    backgroundColor: colors.blue,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginTop: spacing.lg,
  },
  retryText: { color: colors.paper, fontSize: 13, fontWeight: "700" },

  skeleton: {
    backgroundColor: colors.line,
    borderRadius: 6,
    opacity: 0.6,
  },
  skeletonCard: { backgroundColor: colors.paper },
});
