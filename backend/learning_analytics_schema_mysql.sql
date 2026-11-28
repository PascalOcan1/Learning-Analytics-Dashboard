-- =========================================================
-- Learning Analytics Dashboard — Starter Schema (MySQL 8.0+)
-- =========================================================

-- ---------- USERS ----------
CREATE TABLE users (
    user_id       INT AUTO_INCREMENT PRIMARY KEY,
    first_name    VARCHAR(100) NOT NULL,
    last_name     VARCHAR(100) NOT NULL,
    email         VARCHAR(255) UNIQUE NOT NULL,
    role          VARCHAR(20) NOT NULL CHECK (role IN ('student','teacher','admin')),
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ---------- COURSES ----------
CREATE TABLE courses (
    course_id     INT AUTO_INCREMENT PRIMARY KEY,
    course_name   VARCHAR(255) NOT NULL,
    subject       VARCHAR(100),
    term          VARCHAR(50),
    teacher_id    INT,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (teacher_id) REFERENCES users(user_id)
) ENGINE=InnoDB;

-- ---------- ENROLLMENTS ----------
CREATE TABLE enrollments (
    enrollment_id   INT AUTO_INCREMENT PRIMARY KEY,
    student_id      INT,
    course_id       INT,
    enrollment_date DATE DEFAULT (CURRENT_DATE),
    status          VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active','dropped','completed')),
    FOREIGN KEY (student_id) REFERENCES users(user_id),
    FOREIGN KEY (course_id) REFERENCES courses(course_id),
    UNIQUE KEY uq_student_course (student_id, course_id)
) ENGINE=InnoDB;

-- ---------- LEARNING OBJECTIVES / STANDARDS ----------
CREATE TABLE learning_objectives (
    objective_id   INT AUTO_INCREMENT PRIMARY KEY,
    course_id      INT,
    code           VARCHAR(50),
    description    TEXT,
    subject_area   VARCHAR(100),
    FOREIGN KEY (course_id) REFERENCES courses(course_id)
) ENGINE=InnoDB;

-- ---------- ASSESSMENTS ----------
CREATE TABLE assessments (
    assessment_id  INT AUTO_INCREMENT PRIMARY KEY,
    course_id      INT,
    title          VARCHAR(255) NOT NULL,
    type           VARCHAR(50) CHECK (type IN ('quiz','test','assignment','project','exam')),
    max_score      DECIMAL(6,2) NOT NULL,
    weight         DECIMAL(5,2) DEFAULT 1.0,
    assigned_date  DATE,
    due_date       DATE,
    FOREIGN KEY (course_id) REFERENCES courses(course_id)
) ENGINE=InnoDB;

-- ---------- QUESTIONS (optional granular skill tagging) ----------
CREATE TABLE questions (
    question_id    INT AUTO_INCREMENT PRIMARY KEY,
    assessment_id  INT,
    objective_id   INT,
    question_text  TEXT,
    max_points     DECIMAL(5,2) DEFAULT 1.0,
    FOREIGN KEY (assessment_id) REFERENCES assessments(assessment_id),
    FOREIGN KEY (objective_id) REFERENCES learning_objectives(objective_id)
) ENGINE=InnoDB;

-- ---------- SUBMISSIONS / SCORES ----------
CREATE TABLE submissions (
    submission_id   INT AUTO_INCREMENT PRIMARY KEY,
    student_id      INT,
    assessment_id   INT,
    score           DECIMAL(6,2),
    attempt_number  INT DEFAULT 1,
    submitted_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    time_spent_secs INT,
    FOREIGN KEY (student_id) REFERENCES users(user_id),
    FOREIGN KEY (assessment_id) REFERENCES assessments(assessment_id),
    UNIQUE KEY uq_submission (student_id, assessment_id, attempt_number)
) ENGINE=InnoDB;

-- Question-level responses (for skill-gap analysis)
CREATE TABLE question_responses (
    response_id     INT AUTO_INCREMENT PRIMARY KEY,
    submission_id   INT,
    question_id     INT,
    is_correct      BOOLEAN,
    points_earned   DECIMAL(5,2),
    time_taken_secs INT,
    FOREIGN KEY (submission_id) REFERENCES submissions(submission_id),
    FOREIGN KEY (question_id) REFERENCES questions(question_id)
) ENGINE=InnoDB;

-- ---------- ATTENDANCE ----------
CREATE TABLE attendance (
    attendance_id  INT AUTO_INCREMENT PRIMARY KEY,
    student_id     INT,
    course_id      INT,
    class_date     DATE NOT NULL,
    status         VARCHAR(20) CHECK (status IN ('present','absent','late','excused')),
    FOREIGN KEY (student_id) REFERENCES users(user_id),
    FOREIGN KEY (course_id) REFERENCES courses(course_id),
    UNIQUE KEY uq_attendance (student_id, course_id, class_date)
) ENGINE=InnoDB;

-- ---------- ENGAGEMENT EVENTS ----------
CREATE TABLE engagement_events (
    event_id       BIGINT AUTO_INCREMENT PRIMARY KEY,
    student_id     INT,
    course_id      INT,
    event_type     VARCHAR(50), -- login, resource_view, video_watch, forum_post, etc.
    resource_id    INT,
    duration_secs  INT,
    event_time     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    metadata       JSON,        -- flexible field for event-specific details
    FOREIGN KEY (student_id) REFERENCES users(user_id),
    FOREIGN KEY (course_id) REFERENCES courses(course_id)
) ENGINE=InnoDB;

-- ---------- AGGREGATE / ROLLUP TABLES (for dashboard performance) ----------
CREATE TABLE daily_student_summary (
    summary_id      INT AUTO_INCREMENT PRIMARY KEY,
    student_id      INT,
    course_id       INT,
    summary_date    DATE NOT NULL,
    avg_score       DECIMAL(6,2),
    attendance_rate DECIMAL(5,2),
    engagement_mins INT,
    FOREIGN KEY (student_id) REFERENCES users(user_id),
    FOREIGN KEY (course_id) REFERENCES courses(course_id),
    UNIQUE KEY uq_daily_summary (student_id, course_id, summary_date)
) ENGINE=InnoDB;

-- ---------- AUDIT LOG (for FERPA / access compliance) ----------
CREATE TABLE access_logs (
    log_id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    accessed_by        INT,
    target_student_id  INT,
    action             VARCHAR(100),
    accessed_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (accessed_by) REFERENCES users(user_id),
    FOREIGN KEY (target_student_id) REFERENCES users(user_id)
) ENGINE=InnoDB;

-- ---------- INDEXES ----------
CREATE INDEX idx_submissions_student ON submissions(student_id);
CREATE INDEX idx_submissions_assessment ON submissions(assessment_id);
CREATE INDEX idx_attendance_student_date ON attendance(student_id, class_date);
CREATE INDEX idx_engagement_student_time ON engagement_events(student_id, event_time);
CREATE INDEX idx_enrollments_course ON enrollments(course_id);
CREATE INDEX idx_daily_summary_lookup ON daily_student_summary(student_id, course_id, summary_date);
