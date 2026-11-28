# Learning Analytics Dashboard

A role-based learning analytics application for students, teachers, and administrators. The mobile client is built with React Native and Expo; a PHP REST API reads and updates data in MySQL.

## Project at a glance

| Area | Technology |
| --- | --- |
| Mobile app | React Native, Expo, React Navigation |
| API | PHP 8+, JSON REST endpoints, PDO |
| Database | MySQL 8.0+ |
| Charts | `react-native-chart-kit` and `react-native-svg` |

### Main features

- **Students:** register and sign in, browse the course catalog, enroll in or drop courses, and review course and learning analytics.
- **Teachers:** view assigned courses, inspect student performance, compare classes, and review learner alerts.
- **Administrators:** view institution-wide counts and staffing coverage, browse courses, compare classes, review alerts, and manage course-teacher assignments.
- **Learning analytics:** view assessment performance, attendance, engagement, assessment history, and skill mastery where source data is available.
- **At-risk indicators:** flag an active student-course enrollment when the average assessment score is below 60% or attendance is below 80%. Missing score or attendance data is not, by itself, treated as a risk.

The alerts are intended to support human follow-up; they are not a diagnosis or an automated decision about a learner.

## Screenshots and demonstration

Add screenshots captured from the running app under `docs/screenshots/` before assessment. Use synthetic data, and include at least the student, teacher, and admin experiences. Captions should explain what each screenshot demonstrates. Do not commit real learner records, passwords, API keys, or database credentials.

## Architecture

```mermaid
flowchart LR
    S[Student / Teacher / Admin] --> M[Expo React Native app]
    M -->|JSON over HTTP, bearer token| A[PHP REST API]
    A -->|PDO| D[(MySQL database)]
```

The mobile API wrapper is in `mobile/src/api/client.js`. The backend validates bearer tokens and applies role and course-access checks in its API endpoints. Passwords are hashed with PHP's `password_hash`; login tokens are opaque, expire after seven days, and are stored in the `auth_tokens` table.

### Repository structure

```text
backend/
  api/                    Authentication, courses, enrollments, analytics endpoints
  config/db/db.php        PDO / MySQL connection
  utils/                  Authentication, authorization, and shared helpers
  examples/               Example CRUD usage
  *.sql                   Schema, add-ons, and demo data
mobile/
  App.js                  Expo application entry point
  src/api/                API client
  src/navigation/         Role-based navigation
  src/screens/            Student, teacher, and admin screens
  src/theme.js            Shared visual theme
```

### Data model

The schema in `backend/learning_analytics_schema_mysql.sql` includes users, courses, enrollments, assessments, submissions, attendance, learning objectives, questions, question responses, engagement events, and supporting analytics tables. Authentication adds `password_hash` to users and creates `auth_tokens`. The optional `course_teachers` table supports multiple teachers per course; the API creates it if it is missing.

## Run locally

### Prerequisites

- Node.js and npm
- PHP 8+ with the `pdo_mysql` extension enabled
- MySQL 8.0+
- Expo Go on a physical device, or an Android/iOS simulator

### 1. Create and initialize the database

Create a **new, empty** database named `lad` (or use another name and set `DB_NAME` for PHP). Run these scripts against that database, in order:

1. `backend/learning_analytics_schema_mysql.sql`
2. `backend/auth_tokens_addon.sql`
3. `backend/course_teachers_addon.sql` (optional; the API can create this table)
4. `backend/seed_dummy_data.sql` (optional, for the demo accounts and sample analytics)

> **Warning:** `seed_dummy_data.sql` truncates and replaces data in several tables. Run it only against a disposable development database, never a database whose contents you need to keep.

The demo accounts use the password `password`:

| Role | Email |
| --- | --- |
| Administrator | `admin@example.com` |
| Teacher | `teacher@example.com` |

The seed also creates student demo accounts. Newly registered accounts are assigned the student role; create or promote teacher/admin accounts only in a controlled development database.

### 2. Configure and start the PHP API

Set `DB_HOST`, `DB_NAME`, `DB_USER`, and `DB_PASS` in the environment used to start PHP. The development defaults in `backend/config/db/db.php` are `localhost`, `lad`, `root`, and an empty password; use values appropriate for your local MySQL setup.

From the repository root, start PHP's built-in server:

```sh
php -S 0.0.0.0:8080 -t backend
```

Check the database/API connection at `http://localhost:8080/api/health.php`. A successful response is:

```json
{"ok":true,"database":"connected"}
```

### 3. Configure and start the mobile app

Install dependencies:

```sh
npm install --prefix mobile
```

Copy `mobile/.env.example` to `mobile/.env`, then set `EXPO_PUBLIC_API_URL` to the API address reachable from the device running the app. For the PHP server command above, the URL must end in `/api`:

| Runtime | Example API URL |
| --- | --- |
| Android emulator | `http://10.0.2.2:8080/api` |
| iOS simulator | `http://localhost:8080/api` |
| Physical device with Expo Go | `http://YOUR_COMPUTER_LAN_IP:8080/api` |

For a physical device, the phone and computer must be on the same network, and the computer firewall must allow the connection. Restart Expo after changing `.env`.

Start Expo from the repository root:

```sh
npm run mobile:start
```

Alternatively, run `npm start` from the `mobile` directory. Scan the Expo QR code with Expo Go, or launch a configured simulator from the Expo terminal.

The mobile project currently declares Expo `^57.0.25` in `mobile/package.json`; use the project dependencies rather than relying on the older SDK version mentioned in earlier documentation.

## API overview

The API base URL is the backend's `/api` directory. Protected endpoints require `Authorization: Bearer <token>`.

| Endpoint | Method | Purpose / access |
| --- | --- | --- |
| `/health.php` | GET | Check API-to-database connectivity; no login required |
| `/register.php` | POST | Create a student account |
| `/auth.php` | POST | Sign in and issue a token |
| `/courses.php` | GET | List the signed-in user's courses/catalog, depending on role |
| `/enroll.php` | POST | Enroll in or drop a course; student only |
| `/course_detail.php?course_id={id}` | GET | View course details |
| `/course_assign.php` | POST | Allocate/deallocate a teacher; admin only |
| `/teachers.php` | GET | List teachers for course administration |
| `/students.php?course_id={id}` | GET | View course roster and performance/risk indicators; teacher/admin with course access |
| `/student_detail.php?student_id={id}&course_id={id}` | GET | View permitted student analytics and assessment detail |
| `/admin.php` | GET | Institution summary; admin only |

Registration requires first name, last name, a valid email address, and a password of at least eight characters. Students can have up to six active course enrollments.

## Metrics and interpretation

- **Assessment performance:** scores are normalized against each assessment's maximum score before averaging.
- **Attendance:** the percentage of recorded attendance entries marked `present`.
- **At-risk flag:** score below 60% **or** attendance below 80%; a student-course enrollment can be flagged for either or both reasons.
- **Admin at-risk count:** counts flagged active student-course enrollments, not necessarily unique students across the institution.
- **Staffing coverage:** courses with at least one assigned teacher divided by total courses. A course with no teacher is counted as unassigned.
- **Upcoming work:** assessments whose due date is today or later.

These indicators depend on the quality and completeness of the records loaded into MySQL. They are descriptive signals for educators, not predictive guarantees.

## Verification before submission

There is no automated test command currently defined in the mobile package. Before submitting, run through the following manual checks on the target device/emulator and record the actual result, platform, and date in your assessment evidence:

- Confirm `/api/health.php` reports a database connection.
- Register a student and sign in with the resulting account.
- As a student, browse the catalog and enroll in/drop a course; verify that the course limit is enforced.
- As a teacher, open an assigned course, view a roster, and open a student's analytics.
- As an admin, check the institution summary, course-teacher allocation, class comparison, and alerts.
- Confirm that a student cannot access another student's detail, a teacher cannot access an unassigned course, and non-admin accounts cannot open admin-only endpoints.
- Check loading, empty-data, refresh, and recoverable error states where practical.

Do not mark a check as passed unless you have run it. Include screenshots or a short recording as supporting evidence, with demo data only.

## Limitations and future work

- Registration currently creates student accounts only; there is no password-reset flow or in-app role management.
- The app displays analytics from records already loaded into the database; it does not provide teacher assessment/attendance data entry or an LMS import workflow.
- Alerts are in-app only; there are no push notifications.
- Large rosters are not paginated.
- Authentication tokens are static opaque tokens with a seven-day expiry; refresh-token rotation is not implemented.

## Security, privacy, and attribution

This repository is a development/assessment project, not a production deployment. Before production use:

- Restrict the wildcard CORS origin in `backend/utils/helpers.php` to trusted origins.
- Store tokens securely; the current implementation stores token values in the database and keeps the mobile token in `AsyncStorage`. Use platform-secure storage for a production app.
- Add login rate limiting and review the authentication and session lifecycle.
- Use HTTPS and secure, least-privilege database credentials.
- Keep `.env` files and real credentials out of GitHub. Use synthetic learner data in the repository and demo.

No license file is currently provided. Add a license only after deciding how you want the project to be reused, and retain required attributions for any third-party assets or code included in the repository.
