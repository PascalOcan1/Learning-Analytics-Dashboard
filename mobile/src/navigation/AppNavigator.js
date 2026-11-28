import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import CourseListScreen from '../screens/CourseListScreen';
import CourseDetailScreen from '../screens/CourseDetailScreen';
import StudentListScreen from '../screens/StudentListScreen';
import StudentDetailScreen from '../screens/StudentDetailScreen';
import StudentOverviewScreen from '../screens/StudentOverviewScreen';
import TeacherOverviewScreen from '../screens/TeacherOverviewScreen';
import ClassInsightsScreen from '../screens/ClassInsightsScreen';
import AlertsScreen from '../screens/AlertsScreen';
import AdminScreen from '../screens/AdminScreen';
import WelcomeScreen from '../screens/WelcomeScreen';
import StudentAnalyticsScreen from '../screens/StudentAnalyticsScreen';
import StudentCoursesScreen from '../screens/StudentCoursesScreen';
import ProfileScreen from '../screens/ProfileScreen';
import { colors } from '../theme';

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

const tabScreenOptions = {
  headerShown: true,
  headerStyle: { backgroundColor: colors.canvas },
  headerTintColor: colors.ink,
  headerTitleStyle: { fontFamily: 'Poppins_800ExtraBold', fontWeight: '800' },
  headerShadowVisible: false,
  tabBarActiveTintColor: colors.navy,
  tabBarInactiveTintColor: colors.muted,
  tabBarHideOnKeyboard: true,
  tabBarLabelStyle: { fontFamily: 'Poppins_700Bold', fontSize: 11 },
  tabBarStyle: {
    backgroundColor: colors.paper,
    borderTopColor: colors.line,
    height: 66,
    paddingBottom: 8,
    paddingTop: 7,
  },
};

function tabIcon(name) {
  return ({ color, size }) => <Ionicons name={name} color={color} size={size} />;
}

function StudentTabs() {
  return (
    <Tabs.Navigator screenOptions={tabScreenOptions}>
      <Tabs.Screen
        name="Home"
        component={StudentOverviewScreen}
        options={{ title: 'Home', tabBarIcon: tabIcon('home-outline') }}
      />
      <Tabs.Screen
        name="Courses"
        component={StudentCoursesScreen}
        options={{ title: 'My Courses', tabBarIcon: tabIcon('book-outline') }}
      />
      <Tabs.Screen
        name="Analytics"
        component={StudentAnalyticsScreen}
        options={{ title: 'My Analytics', tabBarIcon: tabIcon('analytics-outline') }}
      />
      <Tabs.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ title: 'Profile', tabBarIcon: tabIcon('person-circle-outline') }}
      />
    </Tabs.Navigator>
  );
}

function TeacherTabs() {
  return (
    <Tabs.Navigator screenOptions={tabScreenOptions}>
      <Tabs.Screen
        name="Home"
        component={TeacherOverviewScreen}
        options={{ title: 'Overview', tabBarLabel: 'Overview', tabBarIcon: tabIcon('home-outline') }}
      />
      <Tabs.Screen
        name="Courses"
        component={CourseListScreen}
        options={{ title: 'My Courses', tabBarIcon: tabIcon('book-outline') }}
      />
      <Tabs.Screen
        name="ClassInsights"
        component={ClassInsightsScreen}
        options={{ title: 'Class Comparison', tabBarLabel: 'Classes', tabBarIcon: tabIcon('stats-chart-outline') }}
      />
      <Tabs.Screen
        name="Alerts"
        component={AlertsScreen}
        options={{ title: 'Alerts', tabBarIcon: tabIcon('warning-outline') }}
      />
      <Tabs.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ title: 'Profile', tabBarIcon: tabIcon('person-circle-outline') }}
      />
    </Tabs.Navigator>
  );
}

function AdminTabs() {
  return (
    <Tabs.Navigator screenOptions={tabScreenOptions}>
      <Tabs.Screen
        name="Admin"
        component={AdminScreen}
        options={{ title: 'Overview', tabBarLabel: 'Admin', tabBarIcon: tabIcon('shield-checkmark-outline') }}
      />
      <Tabs.Screen
        name="Courses"
        component={CourseListScreen}
        options={{ title: 'All Courses', tabBarIcon: tabIcon('book-outline') }}
      />
      <Tabs.Screen
        name="ClassInsights"
        component={ClassInsightsScreen}
        options={{ title: 'Class Comparison', tabBarLabel: 'Classes', tabBarIcon: tabIcon('stats-chart-outline') }}
      />
      <Tabs.Screen
        name="Alerts"
        component={AlertsScreen}
        options={{ title: 'Alerts', tabBarIcon: tabIcon('warning-outline') }}
      />
      <Tabs.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ title: 'Profile', tabBarIcon: tabIcon('person-circle-outline') }}
      />
    </Tabs.Navigator>
  );
}

function rootNavigation(navigation) {
  let current = navigation;
  let parent = navigation.getParent();
  while (parent) {
    current = parent;
    parent = current.getParent();
  }
  return current;
}

async function logOut(navigation) {
  try {
    await AsyncStorage.multiRemove(['authToken', 'authUser']);
  } catch {}
  rootNavigation(navigation).replace('Login');
}

function LogoutButton({ navigation }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Log out"
      hitSlop={8}
      onPress={() => { void logOut(navigation); }}
      style={({ pressed }) => [styles.logoutButton, pressed && styles.logoutPressed]}
    >
      <Text style={styles.logoutText}>Log out</Text>
    </Pressable>
  );
}

export default function AppNavigator() {
  const [initialRoute, setInitialRoute] = useState(null);

  useEffect(() => {
    AsyncStorage.multiRemove(['authToken', 'authUser'])
      .then(() => setInitialRoute('Welcome'))
      .catch(() => setInitialRoute('Welcome'));
  }, []);

  if (!initialRoute) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName={initialRoute}
        screenOptions={({ route, navigation }) => ({
          headerStyle: { backgroundColor: colors.canvas },
          headerTintColor: colors.ink,
          headerTitleStyle: { fontFamily: 'Poppins_800ExtraBold', fontWeight: '800' },
          headerShadowVisible: false,
          headerRight: ['Welcome', 'Login', 'Register', 'MainTabs', 'TeacherTabs', 'AdminTabs'].includes(route.name)
            ? undefined
            : () => <LogoutButton navigation={navigation} />,
        })}
      >
        <Stack.Screen name="Welcome" component={WelcomeScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Register" component={RegisterScreen} options={{ headerShown: false }} />
        <Stack.Screen name="MainTabs" component={StudentTabs} options={{ headerShown: false }} />
        <Stack.Screen name="TeacherTabs" component={TeacherTabs} options={{ headerShown: false }} />
        <Stack.Screen name="AdminTabs" component={AdminTabs} options={{ headerShown: false }} />
        <Stack.Screen name="CourseDetail" component={CourseDetailScreen} />
        <Stack.Screen name="StudentList" component={StudentListScreen} />
        <Stack.Screen name="StudentDetail" component={StudentDetailScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  logoutButton: { paddingHorizontal: 4, paddingVertical: 6 },
  logoutPressed: { opacity: 0.55 },
  logoutText: { color: colors.red, fontSize: 13, fontWeight: '800' },
});
