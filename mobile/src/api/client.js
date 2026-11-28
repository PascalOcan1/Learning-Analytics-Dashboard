import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Set EXPO_PUBLIC_API_URL for a physical Expo Go device or a custom PHP server.
// WAMP example: http://192.168.1.25/lad-app/backend/api
const DEFAULT_BASE_URL = Platform.OS === 'android'
  ? 'http://10.0.2.2/lad-app/backend/api'
  : 'http://localhost/lad-app/backend/api';
const BASE_URL = (process.env.EXPO_PUBLIC_API_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
const REQUEST_TIMEOUT_MS = 10000;

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };

  if (auth) {
    const token = await AsyncStorage.getItem('authToken');
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let res;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    res = await fetch(`${BASE_URL}/${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error(`The server did not respond within 10 seconds. Check that PHP is running and BASE_URL is correct: ${BASE_URL}`);
    }
    throw new Error(`Unable to connect to the server at ${BASE_URL}. Check that PHP is running and the device can reach your computer.`);
  } finally {
    clearTimeout(timeout);
  }

  const responseText = await res.text();
  let data = {};
  try {
    data = responseText ? JSON.parse(responseText) : {};
  } catch (error) {
    throw new Error(`The server returned an invalid response (${res.status}). Check the PHP server logs.`);
  }

  if (res.status === 401 && auth) {
    await AsyncStorage.removeItem('authToken');
    await AsyncStorage.removeItem('authUser');
  }

  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  checkBackend: () => request('health.php', { auth: false }),

  login: (email, password) =>
    request('auth.php', { method: 'POST', body: { email, password }, auth: false }),

  register: (firstName, lastName, email, password) =>
    request('register.php', {
      method: 'POST',
      body: { first_name: firstName, last_name: lastName, email, password },
      auth: false,
    }),

  getCourses: () => request('courses.php'),

  updateEnrollment: (courseId, action) =>
    request('enroll.php', {
      method: 'POST',
      body: { course_id: courseId, action },
    }),

  getCourseDetail: (courseId) =>
    request(`course_detail.php?course_id=${encodeURIComponent(courseId)}`),

  getTeachers: () => request('teachers.php'),

  assignCourseTeacher: (courseId, teacherId, action) =>
    request('course_assign.php', {
      method: 'POST',
      body: { course_id: courseId, teacher_id: teacherId, action },
    }),

  getCourseStudents: (courseId) =>
    request(`students.php?course_id=${encodeURIComponent(courseId)}`),

  getStudentDetail: (studentId, courseId) =>
    request(
      `student_detail.php?student_id=${encodeURIComponent(studentId)}&course_id=${encodeURIComponent(courseId)}`,
    ),

  getAdminSummary: () => request('admin.php'),
};
