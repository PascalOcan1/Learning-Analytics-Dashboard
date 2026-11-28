-- Optional: extra teachers per course. The API also creates this table if missing.
CREATE TABLE IF NOT EXISTS course_teachers (
    course_id INT NOT NULL,
    teacher_id INT NOT NULL,
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (course_id, teacher_id),
    INDEX idx_ct_teacher (teacher_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO course_teachers (course_id, teacher_id)
SELECT course_id, teacher_id FROM courses WHERE teacher_id IS NOT NULL;
