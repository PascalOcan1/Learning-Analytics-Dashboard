<?php
// Example only — not wired to an HTTP route. Run with: php examples/crud_usage.php
require_once __DIR__ . '/../crud/all.php';

// CREATE a teacher
$teacherId = createUser([
    'first_name' => 'Amina',
    'last_name'  => 'Okello',
    'email'      => 'amina.okello@example.edu',
    'role'       => 'teacher',
    'password'   => 'change-me-123', // auto-hashed into password_hash
]);

// CREATE a course taught by them
$courseId = createCourse([
    'course_name' => 'Intro to Biology',
    'subject'     => 'Science',
    'term'        => '2026-T1',
    'teacher_id'  => $teacherId,
]);

// CREATE a student and enroll them
$studentId = createUser([
    'first_name' => 'Pascal',
    'last_name'  => 'Otim',
    'email'      => 'pascal.otim@example.edu',
    'role'       => 'student',
    'password'   => 'change-me-456',
]);
createEnrollment(['student_id' => $studentId, 'course_id' => $courseId]);

// CREATE an assessment and a submission
$assessmentId = createAssessment([
    'course_id'     => $courseId,
    'title'         => 'Quiz 1: Cell Structure',
    'type'          => 'quiz',
    'max_score'     => 20,
    'assigned_date' => '2026-09-01',
    'due_date'      => '2026-09-08',
]);
createSubmission([
    'student_id'    => $studentId,
    'assessment_id' => $assessmentId,
    'score'         => 17,
]);

// READ — list everything in the course
echo "Students in course:\n";
print_r(listEnrollments(['course_id' => $courseId]));

// UPDATE — bump the score after regrading
$submissions = listSubmissions(['student_id' => $studentId, 'assessment_id' => $assessmentId]);
if ($submissions) {
    updateSubmission((int) $submissions[0]['submission_id'], ['score' => 18]);
}

// DELETE — remove the test data
deleteSubmission((int) $submissions[0]['submission_id']);
deleteAssessment($assessmentId);
deleteEnrollment(
    (int) listEnrollments(['student_id' => $studentId, 'course_id' => $courseId])[0]['enrollment_id']
);
deleteCourse($courseId);
deleteUser($studentId);
deleteUser($teacherId);

echo "Done.\n";
