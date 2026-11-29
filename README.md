## NAME: ABWOLA PASCAL OCAN
## REGISTRATION NUMBER: 23/U/2184/GIM/PS
## STUDENT NUMBER: 2301002184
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

The screenshots below show the student, teacher, and administrator experiences, along with key mobile onboarding screens. They are stored in [`docs/screenshots/`](docs/screenshots/). Use synthetic data in screenshots; do not commit real learner records, passwords, API keys, or database credentials.

### Web app

**Student analytics** — course performance and topic mastery.

<img src="docs/screenshots/Web/student%20analytics.png" alt="Student analytics page showing overall performance and topic mastery" width="720">

**Teacher dashboard** — class performance, learners, and follow-up indicators.

<img src="docs/screenshots/Web/teachers%20dashboard.png" alt="Teacher dashboard showing class performance and learner support indicators" width="720">

**Administrator overview** — institution staffing coverage, enrollment, and alerts.

<img src="docs/screenshots/Web/admin%20dashboard%20institution%20overview.png" alt="Administrator overview showing institution-wide staffing and learner metrics" width="720">

### Mobile app

**Onboarding** — introduction to the Learning Analytics app.

<img src="docs/screenshots/Mobile/onboarding/1.png" alt="Mobile onboarding screen introducing Learning Analytics" width="320">

**Sign in** — mobile login screen.

<img src="docs/screenshots/Mobile/login.png" alt="Mobile sign-in screen" width="320">

**Create an account** — mobile student registration screen.

<img src="docs/screenshots/Mobile/register.png" alt="Mobile registration screen" width="320">

**Student courses** — enrollment slots and current course enrollments.

<img src="docs/screenshots/Mobile/student%20course%20overview.png" alt="Mobile student course overview showing enrollment status and courses" width="320">

**Teacher dashboard** — class counts, learner metrics, and course performance.

<img src="docs/screenshots/Mobile/teachers%20dashboard%20overview1.png" alt="Mobile teacher dashboard showing class and learner metrics" width="320">

**Teacher performance** — cohort averages, priority support, and class performance.

<img src="docs/screenshots/Mobile/teachers%20dashboard%20overview2.png" alt="Mobile teacher performance dashboard with cohort and class metrics" width="320">

**Class comparison** — cohort averages, attendance, and at-risk indicators.

<img src="docs/screenshots/Mobile/teacher%20class%20comparison.png" alt="Mobile class comparison showing cohort averages and support indicators" width="320">

**Administrator overview** — institution staffing, enrollment, and support indicators.

<img src="docs/screenshots/Mobile/admin%20dashboard%20overview.png" alt="Mobile administrator overview showing institution metrics" width="320">

**Administrator dashboard** — institution-wide course, learner, and alert summaries.

<img src="docs/screenshots/Mobile/admin%20dashboard%20overview%202.png" alt="Mobile administrator dashboard showing course, learner, and alert summaries" width="320">

## Architecture

### Component architecture

This view shows the main runtime components and how requests move from the role-based app through the PHP API to MySQL. The CRUD repository is a supporting backend library with an example usage; it is separate from the app's listed REST endpoints.

```mermaid
flowchart TB
    subgraph Client["Client: Expo React Native"]
        Actors["Student / Teacher / Administrator"]
        App["App.js<br/>Fonts, splash screen, safe area"]
        Nav["AppNavigator<br/>Role-based navigation"]
        Screens["Screens<br/>Authentication, courses, analytics, alerts, profile"]
        ApiClient["api/client.js<br/>JSON requests, API URL, timeout, bearer token"]
        Session["AsyncStorage<br/>authToken and authUser"]

        Actors --> App --> Nav --> Screens
        Screens --> ApiClient
        Screens -->|Save or read session data| Session
        ApiClient -->|Read token; clear on 401| Session
    end

    subgraph Backend["Backend: PHP 8+"]
        Routes["REST endpoints<br/>Auth, courses, enrollment, student analytics, admin"]
        Guards["Shared helpers<br/>JSON/CORS, token and role checks"]
        Rules["Access and business rules<br/>Course access and enrollment limits"]
        DbConfig["config/db/db.php<br/>PDO connection"]
        Crud["Reusable CRUD repository<br/>Separate supporting module"]

        Routes --> Guards
        Routes --> Rules
        Guards --> DbConfig
        Rules --> DbConfig
        Crud -.-> DbConfig
    end

    Database[("MySQL<br/>Users, courses, enrollments, assessments,<br/>submissions, attendance, engagement,<br/>analytics, tokens and course-teacher assignments")]

    ApiClient -->|JSON over HTTP; bearer token for protected routes| Routes
    Routes -->|JSON response| ApiClient
    DbConfig -->|PDO queries| Database
    Database -->|Rows| DbConfig
```

The backend validates bearer tokens and applies role and course-access checks in its API endpoints. Passwords are hashed with PHP's `password_hash`; login tokens are opaque, expire after seven days, and are stored in the `auth_tokens` table.

### Local development deployment

This diagram describes the local setup documented below, not a production hosting topology.

```mermaid
flowchart LR
    subgraph Device["Android / iOS device or emulator"]
        App["Expo Go<br/>Learning Analytics app"]
    end

    subgraph Computer["Developer computer"]
        Expo["Expo CLI / Metro<br/>JavaScript bundle"]
        PHP["PHP built-in server<br/>backend on port 8080"]
        MySQL[("MySQL server<br/>lad database")]
    end

    App <-->|Development bundle connection| Expo
    App -->|HTTP JSON requests to /api| PHP
    PHP -->|PDO / MySQL| MySQL
```

### Use-case diagram

This UML-style diagram shows the main interactions supported by the application. Actors are shown outside the system boundary; the oval nodes are use cases.

```mermaid
flowchart LR
    Student[Student]
    Teacher[Teacher]
    Admin[Administrator]

    subgraph System["Learning Analytics Dashboard"]
        Register((Register account))
        SignIn((Sign in))
        Catalog((Browse course catalog))
        Enrollment((Enroll in or drop course))
        OwnAnalytics((View own learning analytics))
        AssignedCourses((View assigned courses))
        StudentAnalytics((Review student analytics))
        ClassCompare((Compare classes))
        Alerts((Review at-risk alerts))
        AdminOverview((View institution overview))
        TeacherAllocation((Manage course-teacher assignments))
        Profile((View profile))
    end

    Student --- Register
    Student --- SignIn
    Student --- Catalog
    Student --- Enrollment
    Student --- OwnAnalytics
    Student --- Profile

    Teacher --- SignIn
    Teacher --- AssignedCourses
    Teacher --- StudentAnalytics
    Teacher --- ClassCompare
    Teacher --- Alerts
    Teacher --- Profile

    Admin --- SignIn
    Admin --- AssignedCourses
    Admin --- StudentAnalytics
    Admin --- ClassCompare
    Admin --- Alerts
    Admin --- AdminOverview
    Admin --- TeacherAllocation
    Admin --- Profile
```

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

#### Entity relationship diagram

This is a logical overview of the main database entities; fields are limited to keys and relationship columns for readability. `course_teachers` represents the many-to-many teacher/course assignment, although its add-on script does not declare foreign-key constraints.

```mermaid
erDiagram
    USERS {
        int user_id PK
        string role
        string email
    }
    COURSES {
        int course_id PK
        int teacher_id FK
        string course_name
    }
    COURSE_TEACHERS {
        int course_id PK
        int teacher_id PK
        datetime assigned_at
    }
    ENROLLMENTS {
        int enrollment_id PK
        int student_id FK
        int course_id FK
        string status
    }
    LEARNING_OBJECTIVES {
        int objective_id PK
        int course_id FK
    }
    ASSESSMENTS {
        int assessment_id PK
        int course_id FK
    }
    QUESTIONS {
        int question_id PK
        int assessment_id FK
        int objective_id FK
    }
    SUBMISSIONS {
        int submission_id PK
        int student_id FK
        int assessment_id FK
    }
    QUESTION_RESPONSES {
        int response_id PK
        int submission_id FK
        int question_id FK
    }
    ATTENDANCE {
        int attendance_id PK
        int student_id FK
        int course_id FK
    }
    ENGAGEMENT_EVENTS {
        bigint event_id PK
        int student_id FK
        int course_id FK
    }
    DAILY_STUDENT_SUMMARY {
        int summary_id PK
        int student_id FK
        int course_id FK
    }
    ACCESS_LOGS {
        bigint log_id PK
        int accessed_by FK
        int target_student_id FK
    }
    AUTH_TOKENS {
        int token_id PK
        int user_id FK
    }

    USERS o|--o{ COURSES : primary_teacher
    USERS ||--o{ COURSE_TEACHERS : teacher
    COURSES ||--o{ COURSE_TEACHERS : assignments
    USERS o|--o{ ENROLLMENTS : student
    COURSES o|--o{ ENROLLMENTS : has
    COURSES o|--o{ LEARNING_OBJECTIVES : defines
    COURSES o|--o{ ASSESSMENTS : includes
    ASSESSMENTS o|--o{ QUESTIONS : contains
    LEARNING_OBJECTIVES o|--o{ QUESTIONS : tags
    USERS o|--o{ SUBMISSIONS : submits
    ASSESSMENTS o|--o{ SUBMISSIONS : receives
    SUBMISSIONS o|--o{ QUESTION_RESPONSES : contains
    QUESTIONS o|--o{ QUESTION_RESPONSES : answered_by
    USERS o|--o{ ATTENDANCE : records
    COURSES o|--o{ ATTENDANCE : tracks
    USERS o|--o{ ENGAGEMENT_EVENTS : generates
    COURSES o|--o{ ENGAGEMENT_EVENTS : records
    USERS o|--o{ DAILY_STUDENT_SUMMARY : summarized
    COURSES o|--o{ DAILY_STUDENT_SUMMARY : summarized_for
    USERS o|--o{ ACCESS_LOGS : accesses
    USERS o|--o{ ACCESS_LOGS : is_target_of
    USERS ||--o{ AUTH_TOKENS : owns
```

### Protected API request sequence

This sequence shows a successful sign-in followed by a protected course request.

```mermaid
sequenceDiagram
    actor User
    participant Screen as Login / course screen
    participant Client as Mobile API client
    participant Storage as AsyncStorage
    participant API as PHP API
    participant DB as MySQL

    User->>Screen: Submit email and password
    Screen->>Client: login(email, password)
    Client->>API: POST /auth.php
    API->>DB: Find user and password_hash
    DB-->>API: User record
    API->>API: Verify password and create 7-day token
    API->>DB: Store token in auth_tokens
    API-->>Client: Token and user profile
    Client-->>Screen: Login result
    Screen->>Storage: Save token and user

    Screen->>Client: Request courses
    Client->>Storage: Read authToken
    Storage-->>Client: Token
    Client->>API: GET /courses.php with bearer token
    API->>DB: Validate token and load role
    DB-->>API: Authenticated user
    API->>DB: Query courses allowed for that role
    DB-->>API: Course records
    API-->>Client: JSON response
    Client-->>Screen: Display courses or an error
```

### At-risk classification activity

```mermaid
flowchart TD
    Start([Start with an active student-course enrollment])
    Calculate["Calculate average assessment percentage and attendance percentage"]
    Check{"Score below 60% OR attendance below 80%?"}
    Classify{"Which threshold is crossed?"}
    Score["Flag: score"]
    Attendance["Flag: attendance"]
    Both["Flag: both"]
    Clear["No at-risk flag"]
    Finish([Show in course or admin alerts])

    Start --> Calculate --> Check
    Check -->|No| Clear
    Check -->|Yes| Classify
    Classify -->|Score only| Score
    Classify -->|Attendance only| Attendance
    Classify -->|Both| Both
    Clear --> Finish
    Score --> Finish
    Attendance --> Finish
    Both --> Finish
```

Only available score or attendance measurements can cross a threshold; missing data alone does not create an at-risk flag.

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
| Student | `demo6@example.com` through `demo29@example.com` |

The student range contains 24 accounts; use any one to test the student experience. These are public demo credentials for a disposable local database only—never use them for a deployed or production system. Newly registered accounts are assigned the student role; create or promote teacher/admin accounts only in a controlled development database.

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
