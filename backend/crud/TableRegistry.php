<?php
require_once __DIR__ . '/CrudRepository.php';

/**
 * One CrudRepository instance per table, with an explicit primary key and
 * column whitelist matching learning_analytics_schema_mysql.sql +
 * auth_tokens_addon.sql. Add new tables here as the schema grows.
 */
function crudRepositories(): array
{
    static $repos = null;
    if ($repos !== null) {
        return $repos;
    }

    $repos = [
        'users' => new CrudRepository('users', 'user_id', [
            'first_name', 'last_name', 'email', 'role', 'password_hash',
        ]),

        'courses' => new CrudRepository('courses', 'course_id', [
            'course_name', 'subject', 'term', 'teacher_id',
        ]),

        'enrollments' => new CrudRepository('enrollments', 'enrollment_id', [
            'student_id', 'course_id', 'enrollment_date', 'status',
        ]),

        'learning_objectives' => new CrudRepository('learning_objectives', 'objective_id', [
            'course_id', 'code', 'description', 'subject_area',
        ]),

        'assessments' => new CrudRepository('assessments', 'assessment_id', [
            'course_id', 'title', 'type', 'max_score', 'weight', 'assigned_date', 'due_date',
        ]),

        'questions' => new CrudRepository('questions', 'question_id', [
            'assessment_id', 'objective_id', 'question_text', 'max_points',
        ]),

        'submissions' => new CrudRepository('submissions', 'submission_id', [
            'student_id', 'assessment_id', 'score', 'attempt_number', 'time_spent_secs', 'submitted_at',
        ]),

        'question_responses' => new CrudRepository('question_responses', 'response_id', [
            'submission_id', 'question_id', 'is_correct', 'points_earned', 'time_taken_secs',
        ]),

        'attendance' => new CrudRepository('attendance', 'attendance_id', [
            'student_id', 'course_id', 'class_date', 'status',
        ]),

        'engagement_events' => new CrudRepository('engagement_events', 'event_id', [
            'student_id', 'course_id', 'event_type', 'resource_id', 'duration_secs', 'metadata', 'event_time',
        ]),

        'daily_student_summary' => new CrudRepository('daily_student_summary', 'summary_id', [
            'student_id', 'course_id', 'summary_date', 'avg_score', 'attendance_rate', 'engagement_mins',
        ]),

        'access_logs' => new CrudRepository('access_logs', 'log_id', [
            'accessed_by', 'target_student_id', 'action', 'accessed_at',
        ]),

        'auth_tokens' => new CrudRepository('auth_tokens', 'token_id', [
            'user_id', 'token', 'expires_at',
        ]),
    ];

    return $repos;
}

function repo(string $table): CrudRepository
{
    $repos = crudRepositories();
    if (!isset($repos[$table])) {
        throw new InvalidArgumentException("Unknown table: $table");
    }
    return $repos[$table];
}
