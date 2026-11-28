<?php
require_once __DIR__ . '/config.php';

$page = $_GET['page'] ?? (current_user() ? 'dashboard' : 'login');
$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();
    $action = $_POST['action'] ?? '';
    try {
        if ($action === 'login') {
            $stmt = db()->prepare('SELECT user_id, first_name, last_name, email, role, password_hash FROM users WHERE email = :email');
            $stmt->execute(['email' => strtolower(trim($_POST['email'] ?? ''))]);
            $user = $stmt->fetch();
            if (!$user || !password_verify($_POST['password'] ?? '', $user['password_hash'])) {
                throw new RuntimeException('Invalid email or password.');
            }
            set_user($user);
            redirect('index.php?page=dashboard');
        }
        if ($action === 'register') {
            $first = trim($_POST['first_name'] ?? '');
            $last = trim($_POST['last_name'] ?? '');
            $email = strtolower(trim($_POST['email'] ?? ''));
            $password = $_POST['password'] ?? '';
            if (!$first || !$last || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 8) {
                throw new RuntimeException('Enter your name, a valid email, and a password of at least 8 characters.');
            }
            $stmt = db()->prepare('INSERT INTO users (first_name, last_name, email, role, password_hash) VALUES (:first, :last, :email, "student", :hash)');
            $stmt->execute(['first' => $first, 'last' => $last, 'email' => $email, 'hash' => password_hash($password, PASSWORD_DEFAULT)]);
            set_user(['user_id' => db()->lastInsertId(), 'first_name' => $first, 'last_name' => $last, 'email' => $email, 'role' => 'student']);
            redirect('index.php?page=dashboard');
        }
        if ($action === 'enrollment') {
            $user = require_role(['student']);
            $courseId = (int) ($_POST['course_id'] ?? 0);
            $mode = $_POST['mode'] ?? '';
            $pdo = db();
            $existing = $pdo->prepare('SELECT enrollment_id, status FROM enrollments WHERE student_id = :student AND course_id = :course');
            $existing->execute(['student' => $user['user_id'], 'course' => $courseId]);
            $row = $existing->fetch();
            if ($mode === 'enroll') {
                $active = $pdo->prepare('SELECT COUNT(*) FROM enrollments WHERE student_id = :student AND status = "active"');
                $active->execute(['student' => $user['user_id']]);
                if ((int) $active->fetchColumn() >= STUDENT_MAX_COURSES) throw new RuntimeException('You have reached the six-course limit.');
                if ($row) {
                    $stmt = $pdo->prepare('UPDATE enrollments SET status = "active", enrollment_date = CURRENT_DATE WHERE enrollment_id = :id');
                    $stmt->execute(['id' => $row['enrollment_id']]);
                } else {
                    $stmt = $pdo->prepare('INSERT INTO enrollments (student_id, course_id, status) VALUES (:student, :course, "active")');
                    $stmt->execute(['student' => $user['user_id'], 'course' => $courseId]);
                }
                flash('success', 'You are enrolled in the course.');
            } elseif ($row) {
                $stmt = $pdo->prepare('UPDATE enrollments SET status = "dropped" WHERE enrollment_id = :id');
                $stmt->execute(['id' => $row['enrollment_id']]);
                flash('success', 'Course dropped.');
            }
            redirect('index.php?page=courses');
        }
    } catch (Throwable $exception) {
        $error = $exception->getMessage();
        $page = $action === 'register' ? 'register' : ($action === 'login' ? 'login' : 'courses');
    }
}

if ($page === 'logout') {
    $_SESSION = [];
    session_destroy();
    redirect('index.php?page=login');
}

if (in_array($page, ['login', 'register'], true)) {
    render_auth($page, $error);
    exit;
}

$user = require_user();
$allowedPages = ['dashboard', 'courses', 'course', 'classes', 'alerts', 'analytics', 'profile'];
if (!in_array($page, $allowedPages, true)) $page = 'dashboard';

$view = match ($page) {
    'courses' => render_courses($user, $error),
    'course' => render_course($user),
    'classes' => render_classes($user),
    'alerts' => render_alerts($user),
    'analytics' => render_analytics($user),
    'profile' => render_profile($user),
    default => render_dashboard($user),
};
render_shell($user, $page, $view);

function render_auth(string $page, string $error = ''): void
{
    $isRegister = $page === 'register';
?>
    <!doctype html>
    <html lang="en">

    <head><?php head('Sign in | ' . WEB_APP_NAME); ?></head>

    <body class="auth-body">
        <main class="auth-layout">
            <section class="auth-aside"><a class="brand" href="index.php"><span class="brand-mark">LA</span><span>Learning Analytics</span></a>
                <div class="aside-copy"><span class="eyebrow">LEARNING ANALYTICS</span>
                    <h1>Make progress visible.</h1>
                    <p>A calm command center for learners, teachers, and the people who support them.</p>
                </div>
                <div class="aside-note"><span class="dot"></span> Your learning records, in one clear view.</div>
            </section>
            <section class="auth-panel">
                <div class="auth-card"><span class="eyebrow"><?= $isRegister ? 'CREATE ACCOUNT' : 'WELCOME BACK' ?></span>
                    <h2><?= $isRegister ? 'Start your learning journey.' : 'Sign in to your workspace.' ?></h2>
                    <p class="muted"><?= $isRegister ? 'Create a student account and find your next course.' : 'Pick up where your learning left off.' ?></p><?php if ($error): ?><div class="notice error"><?= e($error) ?></div><?php endif; ?>
                    <form method="post" class="form-stack"><input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="<?= $isRegister ? 'register' : 'login' ?>"><?php if ($isRegister): ?><div class="form-row"><label>First name<input name="first_name" required></label><label>Last name<input name="last_name" required></label></div><?php endif; ?><label>Email<input type="email" name="email" required autocomplete="email"></label><label>Password<input type="password" name="password" required minlength="<?= $isRegister ? 8 : 1 ?>" autocomplete="<?= $isRegister ? 'new-password' : 'current-password' ?>"></label><button class="button primary wide" type="submit"><?= $isRegister ? 'Create account' : 'Sign in' ?><span>→</span></button></form>
                    <p class="switch-copy"><?= $isRegister ? 'Already have an account?' : 'New to Learning Analytics?' ?> <a href="index.php?page=<?= $isRegister ? 'login' : 'register' ?>"><?= $isRegister ? 'Sign in' : 'Create an account' ?></a></p>
                </div>
            </section>
        </main>
    </body>

    </html><?php
        }

        function render_shell(array $user, string $page, string $content): void
        {
            $nav = $user['role'] === 'student'
                ? [['dashboard', 'Overview'], ['courses', 'My courses'], ['analytics', 'My analytics'], ['profile', 'Profile']]
                : [['dashboard', 'Overview'], ['courses', $user['role'] === 'admin' ? 'All courses' : 'My courses'], ['classes', 'Class comparison'], ['alerts', 'Alerts'], ['profile', 'Profile']];
            ?>
    <!doctype html>
    <html lang="en">

    <head><?php head(ucfirst($page) . ' | ' . WEB_APP_NAME); ?></head>

    <body>
        <div class="app-shell">
            <aside class="sidebar"><a class="brand" href="index.php?page=dashboard"><span class="brand-mark">LA</span><span>Learning Analytics</span></a>
                <div class="workspace-label">WORKSPACE</div>
                <nav><?php foreach ($nav as [$key, $label]): ?><a class="nav-item <?= $page === $key ? 'active' : '' ?>" href="index.php?page=<?= $key ?>"><span class="nav-icon"><?= nav_icon($key) ?></span><?= e($label) ?><?php if ($key === 'alerts' && $user['role'] !== 'student'): ?><span class="nav-dot"></span><?php endif; ?></a><?php endforeach; ?></nav>
                <div class="sidebar-bottom">
                    <div class="system-status"><span class="status-dot"></span><span><strong>System online</strong><small>Records are up to date</small></span></div><a class="nav-item" href="index.php?page=logout"><span class="nav-icon">↪</span>Sign out</a>
                </div>
            </aside>
            <main class="main">
                <header class="topbar">
                    <div class="mobile-brand"><span class="brand-mark">LA</span> Learning Analytics</div>
                    <div class="topbar-spacer"></div>
                    <div class="user-menu">
                        <div class="avatar small"><?= initials($user) ?></div>
                        <div><strong><?= e($user['first_name'] . ' ' . $user['last_name']) ?></strong><small><?= e(role_label($user['role'])) ?></small></div><a href="index.php?page=profile" class="chevron">⌄</a>
                    </div>
                </header>
                <div class="page-content"><?= $content ?></div>
            </main>
        </div>
    </body>

    </html><?php
        }

        function render_dashboard(array $user): string
        {
            if ($user['role'] === 'admin') return admin_dashboard($user);
            if ($user['role'] === 'student') return student_dashboard($user);
            return teacher_dashboard($user);
        }

        function student_dashboard(array $user): string
        {
            $courses = accessible_courses($user);
            $scores = [];
            $skills = [];
            $attendance = [];
            foreach ($courses as $course) {
                $detail = student_detail((int) $user['user_id'], (int) $course['course_id']);
                foreach ($detail['scores'] as $score) $scores[] = ((float) $score['score'] / max(1, (float) $score['max_score'])) * 100;
                foreach ($detail['skills'] as $skill) $skills[] = $skill;
            }
            $average = $scores ? round(array_sum($scores) / count($scores)) : null;
            $mastery = $skills ? round(array_sum(array_column($skills, 'mastery_pct')) / count($skills)) : null;
            $weak = array_slice($skills, 0, 3);
            ob_start(); ?><div class="page-heading">
        <div><span class="eyebrow">LEARNING PROGRESS</span>
            <h1>Welcome back<?= $user['first_name'] ? ', ' . e($user['first_name']) : '' ?>.</h1>
            <p class="lead">A focused view of your current learning progress.</p>
        </div><a class="button outline" href="index.php?page=analytics">View analytics <span>→</span></a>
    </div>
    <section class="hero-metric student-hero">
        <div><span class="eyebrow light">OVERALL MASTERY</span><strong><?= format_percent($mastery) ?></strong>
            <p>Average mastery across tracked topics.</p>
        </div>
        <div class="hero-ring"><span><?= count($courses) ?>/6</span><small>courses</small></div>
    </section>
    <div class="kpi-grid">
        <div class="kpi"><span>Overall score</span><strong><?= format_percent($average) ?></strong><small>Across all assessments</small></div>
        <div class="kpi"><span>Assessments</span><strong><?= count($scores) ?></strong><small>Records in your history</small></div>
        <div class="kpi"><span>Active courses</span><strong><?= count($courses) ?></strong><small><?= 6 - count($courses) ?> slots remaining</small></div>
    </div>
    <div class="section-heading">
        <h2>Areas needing attention</h2><a href="index.php?page=analytics">View details →</a>
    </div>
    <div class="attention-list"><?php if ($weak): foreach ($weak as $skill): ?><div class="attention-row"><span class="attention-index">0<?= array_search($skill, $weak, true) + 1 ?></span>
                    <div><strong><?= e($skill['subject_area'] ?: $skill['objective']) ?></strong>
                        <p>Review this topic and complete a practice activity.</p>
                    </div><b><?= format_percent($skill['mastery_pct']) ?></b>
                </div><?php endforeach;
                                else: ?><div class="empty">Topic-level data will appear after assessments are recorded.</div><?php endif; ?></div>
    <div class="section-heading">
        <h2>Continue learning</h2><a href="index.php?page=courses">All courses →</a>
    </div>
    <div class="course-grid"><?php foreach (array_slice($courses, 0, 3) as $course): ?><a class="course-card" href="index.php?page=course&id=<?= $course['course_id'] ?>"><span class="course-tag"><?= e(strtoupper(substr($course['subject'] ?: 'CL', 0, 2))) ?></span>
                <h3><?= e($course['course_name']) ?></h3>
                <p><?= e($course['subject'] ?: 'General') ?> · <?= e($course['term'] ?: 'Current term') ?></p><span class="card-arrow">→</span>
            </a><?php endforeach; ?><?php if (!$courses): ?><div class="empty">You are not enrolled in a course yet. Browse the catalog to get started.</div><?php endif; ?></div><?php return ob_get_clean();
                                                                                                                                                                                }

                                                                                                                                                                                function teacher_dashboard(array $user): string
                                                                                                                                                                                {
                                                                                                                                                                                    $courses = accessible_courses($user);
                                                                                                                                                                                    $students = [];
                                                                                                                                                                                    foreach ($courses as $course) $students = array_merge($students, course_students((int) $course['course_id']));
                                                                                                                                                                                    $students = array_values(array_reduce($students, fn($carry, $item) => $carry[$item['student_id']] ?? ($carry[$item['student_id']] = $item) ? $carry : $carry, []));
                                                                                                                                                                                    $scores = array_filter(array_column($students, 'avg_score_pct'), fn($v) => $v !== null);
                                                                                                                                                                                    $average = $scores ? round(array_sum($scores) / count($scores)) : null;
                                                                                                                                                                                    $risk = array_filter($students, fn($s) => $s['at_risk']);
                                                                                                                                                                                    ob_start(); ?><div class="page-heading">
        <div><span class="eyebrow">TEACHER WORKSPACE</span>
            <h1>Good morning, <?= e($user['first_name']) ?>.</h1>
            <p class="lead">A decision-ready view of performance, participation, and support needs.</p>
        </div><a class="button primary" href="index.php?page=classes">Compare classes <span>→</span></a>
    </div>
    <div class="kpi-grid four">
        <div class="kpi accent-blue"><span>Assigned courses</span><strong><?= count($courses) ?></strong><small>Active classes</small></div>
        <div class="kpi accent-ink"><span>Learners</span><strong><?= count($students) ?></strong><small>Across your classes</small></div>
        <div class="kpi accent-green"><span>Average score</span><strong><?= format_percent($average) ?></strong><small>Cohort performance</small></div>
        <div class="kpi accent-coral"><span>At-risk learners</span><strong><?= count($risk) ?></strong><small>Need follow-up</small></div>
    </div>
    <div class="dashboard-columns">
        <section>
            <div class="section-heading">
                <h2>Class performance</h2><a href="index.php?page=classes">All classes →</a>
            </div>
            <div class="table-card">
                <table>
                    <thead>
                        <tr>
                            <th>Class</th>
                            <th>Learners</th>
                            <th>Average</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody><?php foreach ($courses as $course): $courseStudents = course_students((int) $course['course_id']);
                                                                                                                                                                                        $values = array_filter(array_column($courseStudents, 'avg_score_pct'), fn($v) => $v !== null);
                                                                                                                                                                                        $avg = $values ? round(array_sum($values) / count($values)) : null; ?><tr>
                                <td><a class="table-link" href="index.php?page=course&id=<?= $course['course_id'] ?>"><?= e($course['course_name']) ?></a><small><?= e($course['subject'] ?: 'General') ?></small></td>
                                <td><?= count($courseStudents) ?></td>
                                <td><strong><?= format_percent($avg) ?></strong>
                                    <div class="mini-track"><i style="width:<?= $avg ?: 0 ?>%"></i></div>
                                </td>
                                <td><span class="pill <?= $avg !== null && $avg < 60 ? 'danger' : 'success' ?>"><?= $avg !== null && $avg < 60 ? 'Review' : 'On track' ?></span></td>
                            </tr><?php endforeach; ?></tbody>
                </table><?php if (!$courses): ?><div class="empty">No assigned classes are available.</div><?php endif; ?>
            </div>
        </section>
        <aside>
            <div class="section-heading">
                <h2>Priority support</h2><a href="index.php?page=alerts">View all →</a>
            </div>
            <div class="side-card risk-card">
                <div class="risk-number"><?= count($risk) ?></div>
                <h3><?= $risk ? 'Learners need attention' : 'No learners flagged' ?></h3>
                <p><?= $risk ? 'Review score or attendance signals before the next class.' : 'Your current cohort is above the configured thresholds.' ?></p>
            </div>
            <div class="section-heading">
                <h2>Quick access</h2>
            </div><a class="quick-link" href="index.php?page=courses"><span>▦</span>
                <div><strong>Manage courses</strong><small>Open rosters and course details</small></div><b>→</b>
            </a><a class="quick-link" href="index.php?page=classes"><span>⌁</span>
                <div><strong>Class comparison</strong><small>Find patterns across classes</small></div><b>→</b>
            </a>
        </aside>
    </div><?php return ob_get_clean();
                                                                                                                                                                                }

                                                                                                                                                                                function admin_dashboard(array $user): string
                                                                                                                                                                                {
                                                                                                                                                                                    $c = admin_counts();
                                                                                                                                                                                    $coverage = $c['courses'] ? round($c['assigned_courses'] / $c['courses'] * 100) : null;
                                                                                                                                                                                    ob_start(); ?><div class="page-heading">
        <div><span class="eyebrow">ADMINISTRATION</span>
            <h1>Institution overview.</h1>
            <p class="lead">A snapshot of staffing, coverage, and learners who may need attention.</p>
        </div><a class="button primary" href="index.php?page=courses">Manage catalog <span>→</span></a>
    </div>
    <section class="hero-metric admin-hero">
        <div><span class="eyebrow light">STAFFING COVERAGE</span><strong><?= format_percent($coverage) ?></strong>
            <p><?= $c['assigned_courses'] ?> of <?= $c['courses'] ?> courses have at least one teacher.</p>
        </div>
        <div class="coverage-bars"><i style="height:<?= $coverage ?: 5 ?>%"></i><i style="height:<?= min(100, ($c['teachers'] ?: 1) * 12) ?>%"></i><i style="height:<?= min(100, ($c['students'] ?: 1) * 4) ?>%"></i></div>
    </section>
    <div class="kpi-grid six">
        <div class="kpi"><span>Students</span><strong><?= $c['students'] ?></strong></div>
        <div class="kpi"><span>Teachers</span><strong><?= $c['teachers'] ?></strong></div>
        <div class="kpi"><span>Courses</span><strong><?= $c['courses'] ?></strong></div>
        <div class="kpi"><span>Enrollments</span><strong><?= $c['active_enrollments'] ?></strong></div>
        <div class="kpi"><span>Upcoming work</span><strong><?= $c['upcoming_assessments'] ?></strong></div>
        <div class="kpi accent-coral"><span>Open alerts</span><strong><?= $c['at_risk_flags'] ?></strong></div>
    </div>
    <div class="section-heading">
        <h2>Needs attention</h2>
    </div>
    <div class="attention-grid"><a class="admin-action <?= $c['unassigned_courses'] ? 'warn' : '' ?>" href="index.php?page=courses"><span class="big-number"><?= $c['unassigned_courses'] ?></span><strong>Courses without a teacher</strong>
            <p><?= $c['unassigned_courses'] ? 'Allocate a teacher from a course detail page.' : 'Staffing is complete across the catalog.' ?></p><b>Open courses →</b>
        </a><a class="admin-action <?= $c['unassigned_teachers'] ? 'warn' : '' ?>" href="index.php?page=courses"><span class="big-number"><?= $c['unassigned_teachers'] ?></span><strong>Teachers without a course</strong>
            <p><?= $c['unassigned_teachers'] ? 'Assign these teachers from a course detail page.' : 'No idle teacher accounts right now.' ?></p><b>Review staffing →</b>
        </a><a class="admin-action <?= $c['at_risk_flags'] ? 'alert' : '' ?>" href="index.php?page=alerts"><span class="big-number"><?= $c['at_risk_flags'] ?></span><strong>At-risk student flags</strong>
            <p>Score below 60% or attendance below 80% in a course.</p><b>View alerts →</b>
        </a></div><?php return ob_get_clean();
                                                                                                                                                                                }

                                                                                                                                                                                function render_courses(array $user, string $error = ''): string
                                                                                                                                                                                {
                                                                                                                                                                                    $courses = $user['role'] === 'student' ? all_courses_for_student($user) : accessible_courses($user);
                                                                                                                                                                                    ob_start(); ?><div class="page-heading">
        <div><span class="eyebrow"><?= $user['role'] === 'student' ? 'MY COURSES' : 'COURSE DIRECTORY' ?></span>
            <h1><?= $user['role'] === 'student' ? 'Course overview.' : 'Your classes.' ?></h1>
            <p class="lead"><?= $user['role'] === 'student' ? 'Enroll in a course, review your progress, and keep your learning moving.' : 'Open a class to inspect its roster, performance, and support signals.' ?></p>
        </div>
        <div class="heading-stat"><strong><?= count($courses) ?></strong><span><?= $user['role'] === 'student' ? 'catalog courses' : 'assigned courses' ?></span></div>
    </div><?php if ($error): ?><div class="notice error"><?= e($error) ?></div><?php endif; ?>
    <?php if ($user['role'] === 'student'): ?><div class="slot-strip">
            <div><span class="eyebrow">ENROLLMENT SLOTS</span><strong><?= count(array_filter($courses, fn($course) => $course['enrolled'])) ?>/<?= STUDENT_MAX_COURSES ?></strong></div>
            <div class="slot-track"><i style="width:<?= min(100, count(array_filter($courses, fn($course) => $course['enrolled'])) / STUDENT_MAX_COURSES * 100) ?>%"></i></div><span class="muted">Enroll in up to six courses at a time.</span>
        </div><?php endif; ?><div class="course-grid wide"><?php foreach ($courses as $course): $enrolled = $user['role'] === 'student' && (bool) $course['enrolled']; ?><article class="course-card detailed">
                <div class="course-card-top"><span class="course-tag"><?= e(strtoupper(substr($course['subject'] ?: 'CL', 0, 2))) ?></span><span class="pill <?= $enrolled || $user['role'] !== 'student' ? 'success' : 'neutral' ?>"><?= $enrolled ? 'Enrolled' : ($user['role'] === 'student' ? 'Available' : 'Active') ?></span></div>
                <h3><?= e($course['course_name']) ?></h3>
                <p><?= e($course['subject'] ?: 'General') ?> · <?= e($course['term'] ?: 'Current term') ?></p><?php if (!empty($course['teacher_names'])): ?><small class="course-teacher">Teacher: <?= e($course['teacher_names']) ?></small><?php endif; ?><div class="card-footer"><?php if ($user['role'] === 'student' && !$enrolled): ?><form method="post"><input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="enrollment"><input type="hidden" name="mode" value="enroll"><input type="hidden" name="course_id" value="<?= $course['course_id'] ?>"><button class="button small primary">Enroll <span>+</span></button></form><?php else: ?><a class="button small outline" href="index.php?page=course&id=<?= $course['course_id'] ?>">Open course <span>→</span></a><?php endif; ?><?php if ($enrolled): ?><form method="post"><input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>"><input type="hidden" name="action" value="enrollment"><input type="hidden" name="mode" value="drop"><input type="hidden" name="course_id" value="<?= $course['course_id'] ?>"><button class="text-button danger-text">Drop course</button></form><?php endif; ?></div>
            </article><?php endforeach; ?></div><?php if (!$courses): ?><div class="empty">No courses are available yet.</div><?php endif; ?><?php return ob_get_clean();
                                                                                                                                                                                }

                                                                                                                                                                                function render_course(array $user): string
                                                                                                                                                                                {
                                                                                                                                                                                    $courseId = (int) ($_GET['id'] ?? 0);
                                                                                                                                                                                    $course = course_record($courseId);
                                                                                                                                                                                    if (!$course || ($user['role'] === 'teacher' && !teacherCanAccessCourse(db(), (int) $user['user_id'], $courseId))) return '<div class="empty">This course is not available to your account.</div>';
                                                                                                                                                                                    $students = $user['role'] === 'student' ? [] : course_students($courseId);
                                                                                                                                                                                    $detail = $user['role'] === 'student' ? student_detail((int) $user['user_id'], $courseId) : null;
                                                                                                                                                                                    ob_start(); ?><a class="back-link" href="index.php?page=courses">← Back to courses</a>
        <div class="page-heading course-heading">
            <div><span class="course-tag large"><?= e(strtoupper(substr($course['subject'] ?: 'CL', 0, 2))) ?></span><span class="eyebrow">COURSE DETAIL</span>
                <h1><?= e($course['course_name']) ?></h1>
                <p class="lead"><?= e($course['subject'] ?: 'General') ?> · <?= e($course['term'] ?: 'Current term') ?></p>
            </div><span class="pill success">Active course</span>
        </div><?php if ($user['role'] === 'student'): $scores = $detail['scores'];
                                                                                                                                                                                        $average = $scores ? round(array_sum(array_map(fn($s) => (float) $s['score'] / max(1, (float) $s['max_score']) * 100, $scores)) / count($scores)) : null; ?><div class="kpi-grid three">
                <div class="kpi"><span>Course average</span><strong><?= format_percent($average) ?></strong><small><?= count($scores) ?> assessments recorded</small></div>
                <div class="kpi"><span>Topic areas</span><strong><?= count($detail['skills']) ?></strong><small>Tracked learning objectives</small></div>
                <div class="kpi"><span>Enrollment</span><strong>Active</strong><small>Keep building your record</small></div>
            </div>
            <div class="section-heading">
                <h2>Assessment history</h2>
            </div>
            <div class="table-card">
                <table>
                    <thead>
                        <tr>
                            <th>Assessment</th>
                            <th>Type</th>
                            <th>Score</th>
                            <th>Submitted</th>
                        </tr>
                    </thead>
                    <tbody><?php foreach ($scores as $score): ?><tr>
                                <td><strong><?= e($score['title']) ?></strong></td>
                                <td><?= e(ucfirst($score['type'])) ?></td>
                                <td><strong><?= format_percent((float) $score['score'] / max(1, (float) $score['max_score']) * 100) ?></strong></td>
                                <td><?= format_date($score['submitted_at']) ?></td>
                            </tr><?php endforeach; ?></tbody>
                </table><?php if (!$scores): ?><div class="empty">Complete an assessment to start your progress history.</div><?php endif; ?>
            </div><?php else: ?><div class="kpi-grid three">
                <div class="kpi"><span>Learners</span><strong><?= count($students) ?></strong><small>Active enrollments</small></div>
                <div class="kpi"><span>At-risk</span><strong><?= count(array_filter($students, fn($s) => $s['at_risk'])) ?></strong><small>Need a closer look</small></div>
                <div class="kpi"><span>Teacher access</span><strong>Ready</strong><small>Roster is current</small></div>
            </div>
            <div class="section-heading">
                <h2>Student roster</h2><a href="index.php?page=alerts">View alerts →</a>
            </div>
            <div class="table-card">
                <table>
                    <thead>
                        <tr>
                            <th>Learner</th>
                            <th>Average</th>
                            <th>Attendance</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody><?php foreach ($students as $student): ?><tr>
                                <td>
                                    <div class="person-cell"><span class="avatar tiny"><?= initials($student) ?></span><span><strong><?= e($student['first_name'] . ' ' . $student['last_name']) ?></strong><small><?= e($student['email']) ?></small></span></div>
                                </td>
                                <td><?= format_percent($student['avg_score_pct']) ?></td>
                                <td><?= format_percent($student['attendance_pct']) ?></td>
                                <td><span class="pill <?= $student['at_risk'] ? 'danger' : 'success' ?>"><?= $student['at_risk'] ? 'Needs support' : 'On track' ?></span></td>
                            </tr><?php endforeach; ?></tbody>
                </table><?php if (!$students): ?><div class="empty">No students are enrolled in this course yet.</div><?php endif; ?>
            </div><?php endif; ?><?php return ob_get_clean();
                                                                                                                                                                                }

                                                                                                                                                                                function render_classes(array $user): string
                                                                                                                                                                                {
                                                                                                                                                                                    $courses = accessible_courses($user);
                                                                                                                                                                                    $rows = [];
                                                                                                                                                                                    foreach ($courses as $course) {
                                                                                                                                                                                        $students = course_students((int) $course['course_id']);
                                                                                                                                                                                        $scores = array_filter(array_column($students, 'avg_score_pct'), fn($v) => $v !== null);
                                                                                                                                                                                        $attendance = array_filter(array_column($students, 'attendance_pct'), fn($v) => $v !== null);
                                                                                                                                                                                        $rows[] = ['course' => $course, 'students' => $students, 'average' => $scores ? round(array_sum($scores) / count($scores)) : null, 'attendance' => $attendance ? round(array_sum($attendance) / count($attendance)) : null, 'risk' => count(array_filter($students, fn($s) => $s['at_risk']))];
                                                                                                                                                                                    }
                                                                                                                                                                                    ob_start(); ?><div class="page-heading">
                <div><span class="eyebrow">CLASS COMPARISON</span>
                    <h1>See the shape of your classes.</h1>
                    <p class="lead">Compare performance, participation, and support needs across <?= count($rows) ?> classes.</p>
                </div>
            </div>
            <div class="comparison-card">
                <div class="comparison-copy"><span class="eyebrow light">COHORT VIEW</span><strong><?= $rows ? format_percent(round(array_sum(array_filter(array_column($rows, 'average'), fn($v) => $v !== null)) / max(1, count(array_filter(array_column($rows, 'average'), fn($v) => $v !== null))))) : '—' ?></strong>
                    <p>Average score across your classes</p>
                </div>
                <div class="comparison-chart-wrap">
                    <div class="comparison-chart"><?php foreach ($rows as $row): ?><div><i style="height:<?= $row['average'] ?: 8 ?>%"></i><small><?= e(substr($row['course']['course_name'], 0, 8)) ?></small></div><?php endforeach; ?></div>
                </div>
            </div>
            <div class="section-heading">
                <h2>Class performance</h2>
            </div>
            <div class="table-card">
                <table>
                    <thead>
                        <tr>
                            <th>Class</th>
                            <th>Learners</th>
                            <th>Average score</th>
                            <th>Attendance</th>
                            <th>At risk</th>
                        </tr>
                    </thead>
                    <tbody><?php foreach ($rows as $row): ?><tr>
                                <td><a class="table-link" href="index.php?page=course&id=<?= $row['course']['course_id'] ?>"><?= e($row['course']['course_name']) ?></a><small><?= e($row['course']['subject'] ?: 'General') ?></small></td>
                                <td><?= count($row['students']) ?></td>
                                <td><?= format_percent($row['average']) ?></td>
                                <td><?= format_percent($row['attendance']) ?></td>
                                <td><span class="pill <?= $row['risk'] ? 'danger' : 'success' ?>"><?= $row['risk'] ?></span></td>
                            </tr><?php endforeach; ?></tbody>
                </table>
            </div><?php return ob_get_clean();
                                                                                                                                                                                }

                                                                                                                                                                                function render_alerts(array $user): string
                                                                                                                                                                                {
                                                                                                                                                                                    $courses = accessible_courses($user);
                                                                                                                                                                                    $alerts = [];
                                                                                                                                                                                    foreach ($courses as $course) foreach (course_students((int) $course['course_id']) as $student) if ($student['at_risk']) $alerts[] = [$course, $student];
                                                                                                                                                                                    ob_start(); ?><div class="page-heading">
                <div><span class="eyebrow">SUPPORT QUEUE</span>
                    <h1>Alerts that need a human eye.</h1>
                    <p class="lead">Learners are flagged when score falls below 60% or attendance falls below 80%.</p>
                </div>
                <div class="heading-stat alert-stat"><strong><?= count($alerts) ?></strong><span>open flags</span></div>
            </div>
            <div class="alert-list"><?php foreach ($alerts as [$course, $student]): ?><a class="alert-row" href="index.php?page=course&id=<?= $course['course_id'] ?>"><span class="avatar"> <?= initials($student) ?></span>
                        <div><strong><?= e($student['first_name'] . ' ' . $student['last_name']) ?></strong>
                            <p><?= e($course['course_name']) ?></p>
                        </div>
                        <div class="alert-signal"><span><?= format_percent($student['avg_score_pct']) ?> score</span><span><?= format_percent($student['attendance_pct']) ?> attendance</span></div><b>→</b>
                    </a><?php endforeach; ?><?php if (!$alerts): ?><div class="empty success-empty"><strong>No learners are flagged right now.</strong>
                        <p>Your current records are above the configured risk thresholds.</p>
                    </div><?php endif; ?></div><?php return ob_get_clean();
                                                                                                                                                                                }

                                                                                                                                                                                function render_analytics(array $user): string
                                                                                                                                                                                {
                                                                                                                                                                                    $courses = accessible_courses($user);
                                                                                                                                                                                    $scores = [];
                                                                                                                                                                                    $skills = [];
                                                                                                                                                                                    foreach ($courses as $course) {
                                                                                                                                                                                        $detail = student_detail((int) $user['user_id'], (int) $course['course_id']);
                                                                                                                                                                                        foreach ($detail['scores'] as $score) $scores[] = [$course, $score];
                                                                                                                                                                                        foreach ($detail['skills'] as $skill) $skills[] = $skill;
                                                                                                                                                                                    }
                                                                                                                                                                                    $values = array_map(fn($item) => (float) $item[1]['score'] / max(1, (float) $item[1]['max_score']) * 100, $scores);
                                                                                                                                                                                    $average = $values ? round(array_sum($values) / count($values)) : null;
                                                                                                                                                                                    ob_start(); ?><div class="page-heading">
                <div><span class="eyebrow">MY ANALYTICS</span>
                    <h1>Understand your progress.</h1>
                    <p class="lead">A focused view of your performance across enrolled courses.</p>
                </div>
            </div>
            <section class="analytics-summary"><span class="eyebrow light">OVERALL AVERAGE</span><strong><?= format_percent($average) ?></strong>
                <p><?= count($scores) ?> assessment records across <?= count($courses) ?> courses</p>
                <div class="score-line"><?php foreach (array_slice($values, -12) as $value): ?><i style="height:<?= max(8, $value) ?>%"></i><?php endforeach; ?></div>
            </section>
            <div class="section-heading">
                <h2>Topic mastery</h2>
            </div>
            <div class="mastery-grid"><?php foreach (array_slice($skills, 0, 10) as $skill): ?><div class="mastery-row">
                        <div><strong><?= e($skill['subject_area'] ?: $skill['objective']) ?></strong><span><?= e($skill['objective']) ?></span></div><b><?= format_percent($skill['mastery_pct']) ?></b>
                        <div class="mini-track"><i style="width:<?= $skill['mastery_pct'] ?: 0 ?>%"></i></div>
                    </div><?php endforeach; ?><?php if (!$skills): ?><div class="empty">Topic analytics will appear after assessments are recorded.</div><?php endif; ?></div><?php return ob_get_clean();
                                                                                                                                                                                }

                                                                                                                                                                                function render_profile(array $user): string
                                                                                                                                                                                {
                                                                                                                                                                                    $courses = accessible_courses($user);
                                                                                                                                                                                    ob_start(); ?><div class="page-heading">
                <div><span class="eyebrow">PROFILE</span>
                    <h1>Your account.</h1>
                    <p class="lead">Your <?= e(role_label($user['role'])) ?> workspace and account details.</p>
                </div>
            </div>
            <div class="profile-layout">
                <section class="profile-card">
                    <div class="avatar huge"><?= initials($user) ?></div>
                    <h2><?= e($user['first_name'] . ' ' . $user['last_name']) ?></h2>
                    <p><?= e($user['email']) ?></p><span class="pill blue-pill"><?= e(role_label($user['role'])) ?></span>
                </section>
                <section>
                    <div class="section-heading">
                        <h2>Account</h2>
                    </div>
                    <div class="info-card">
                        <div><span>Email</span><strong><?= e($user['email']) ?></strong></div>
                        <div><span>Role</span><strong><?= e(role_label($user['role'])) ?></strong></div>
                        <div><span>User ID</span><strong>#<?= e((string) $user['user_id']) ?></strong></div>
                        <div><span>Server</span><strong class="online"><i></i>Online</strong></div>
                    </div>
                    <div class="section-heading">
                        <h2><?= $user['role'] === 'student' ? 'Your courses' : 'Course access' ?></h2>
                    </div>
                    <div class="profile-courses"><?php foreach (array_slice($courses, 0, 5) as $course): ?><a href="index.php?page=course&id=<?= $course['course_id'] ?>"><span><?= e(strtoupper(substr($course['subject'] ?: 'CL', 0, 2))) ?></span><strong><?= e($course['course_name']) ?></strong><b>→</b></a><?php endforeach; ?></div>
                </section>
            </div><?php return ob_get_clean();
                                                                                                                                                                                }

                                                                                                                                                                                function head(string $title): void
                                                                                                                                                                                {
                    ?>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <title><?= e($title) ?></title>
            <link rel="preconnect" href="https://fonts.googleapis.com">
            <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
            <link href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
            <link rel="stylesheet" href="web.css"><?php
                                                                                                                                                                                }

                                                                                                                                                                                function nav_icon(string $key): string
                                                                                                                                                                                {
                                                                                                                                                                                    return ['dashboard' => '⌂', 'courses' => '▦', 'analytics' => '⌁', 'classes' => '◫', 'alerts' => '△', 'profile' => '○'][$key] ?? '•';
                                                                                                                                                                                }
