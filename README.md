# Learning Analytics Dashboard — React Native + PHP

## Structure
```
lad-app/
├── backend/                  PHP REST API (PDO/MySQL)
│   ├── config/db.php         DB connection
│   ├── utils/helpers.php     CORS, JSON, bearer-token auth
│   ├── api/auth.php          POST login → returns token
│   ├── api/courses.php       GET courses for logged-in user
│   ├── api/students.php      GET student roster + risk flags for a course
│   ├── api/student_detail.php GET one student's scores + skill mastery
│   └── auth_tokens_addon.sql Adds password_hash + auth_tokens table
└── mobile/                   React Native app (Expo Go / Expo CLI)
    ├── App.js
    └── src/
        ├── api/client.js     fetch wrapper, points at backend
        ├── screens/          Login, CourseList, StudentList, StudentDetail
        └── navigation/       React Navigation stack
```

## Backend setup
1. Create the database using `learning_analytics_schema_mysql.sql` (from earlier), then run `auth_tokens_addon.sql` against the same database.
2. Seed at least one user with a hashed password, e.g. in PHP:
   ```php
   php -r "echo password_hash('yourpassword', PASSWORD_DEFAULT);"
   ```
   Insert that hash into `users.password_hash`.
3. Drop the `backend/` folder onto any PHP 8+ / Apache (or `php -S localhost:8080 -t backend`) server with the `pdo_mysql` extension enabled.
4. Set DB credentials via environment variables (`DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`) or edit `config/db.php` directly.

## Mobile setup
1. `cd mobile && npm install`
2. Update `BASE_URL` in `src/api/client.js` to point at your backend:
   - Android emulator: `http://10.0.2.2/lad-app/backend/api`
   - iOS simulator: `http://localhost/lad-app/backend/api`
   - Expo Go on a physical device: `http://YOUR_COMPUTER_LAN_IP/lad-app/backend/api` (the phone and computer must be on the same network)
   You can also set `EXPO_PUBLIC_API_URL` before starting Expo, for example: `$env:EXPO_PUBLIC_API_URL='http://192.168.1.25:8080/api'`.
3. Start the development server with `npm start` from the `mobile/` folder.
4. Scan the QR code with Expo Go, or press `a`/`i` for an Android emulator or iOS simulator.

Before registering, start the PHP backend, for example: `php -S 0.0.0.0:8080 -t backend`, and include the port in `BASE_URL` (`http://YOUR_COMPUTER_LAN_IP:8080/api`). Run `auth_tokens_addon.sql` against the `lad` database so `users.password_hash` and `auth_tokens` exist.

Copy `mobile/.env.example` to `mobile/.env`, set `EXPO_PUBLIC_API_URL`, then restart Expo. Test the backend directly by opening `GET /health.php`; it should return `{"ok":true,"database":"connected"}` before using login or registration.

From the repository root, use `npm run mobile:start` instead.

The app uses Expo SDK 51, which includes the native-module support required by `react-native-svg` and `react-native-chart-kit` for Expo Go previews.

## What's implemented vs. what's a stub
- **Implemented**: token login, course listing by role, per-course student roster with at-risk flags (score < 60% or attendance < 80%), per-student score history + skill-mastery bar chart.
- **Not implemented (natural next steps)**: registration/password-reset flow, teacher-side data entry (currently read-only, assumes scores are loaded via LMS import or admin tools), push notifications for at-risk alerts, pagination for large rosters, refresh-token rotation (current tokens are static 7-day opaque strings).

## Security notes before production
- `Access-Control-Allow-Origin: *` in `helpers.php` should be scoped to your app's actual origin.
- Tokens are stored in plaintext in `auth_tokens` — fine for a starter, but consider hashing them like passwords.
- Add rate limiting on `auth.php` to prevent brute-force login attempts.
