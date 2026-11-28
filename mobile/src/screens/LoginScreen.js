import React from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Formik } from "formik";
import * as Yup from "yup";
import { api } from "../api/client";
import { colors, radii, shadow } from "../theme";

const loginSchema = Yup.object({
  email: Yup.string()
    .trim()
    .email("Enter a valid email")
    .required("Email is required"),
  password: Yup.string().required("Password is required"),
});

export default function LoginScreen({ navigation }) {
  const handleSubmit = async ({ email, password }) => {
    try {
      const { token, user } = await api.login(email.trim(), password);
      await AsyncStorage.setItem("authToken", token);
      await AsyncStorage.setItem("authUser", JSON.stringify(user));
      navigation.replace(
        user.role === "admin"
          ? "AdminTabs"
          : user.role === "teacher"
            ? "TeacherTabs"
            : "MainTabs",
      );
    } catch (err) {
      Alert.alert("Login failed", err.message);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.brandMark}>
        <Text style={styles.brandMarkText}>LA</Text>
      </View>
      <Text style={styles.kicker}>LEARNING ANALYTICS</Text>
      <Text style={styles.title}>A clearer view of progress.</Text>
      <Text style={styles.subtitle}>
        Keep every learner moving forward with one calm, focused dashboard.
      </Text>
      <Formik
        initialValues={{ email: "", password: "" }}
        validationSchema={loginSchema}
        onSubmit={handleSubmit}
      >
        {({
          values,
          errors,
          touched,
          handleChange,
          handleBlur,
          handleSubmit: submitForm,
          isSubmitting,
        }) => (
          <>
            <TextInput
              style={styles.input}
              placeholder="Email"
              autoCapitalize="none"
              keyboardType="email-address"
              value={values.email}
              onChangeText={handleChange("email")}
              onBlur={handleBlur("email")}
            />
            {touched.email && errors.email && (
              <Text style={styles.error}>{errors.email}</Text>
            )}
            <TextInput
              style={styles.input}
              placeholder="Password"
              secureTextEntry
              value={values.password}
              onChangeText={handleChange("password")}
              onBlur={handleBlur("password")}
            />
            {touched.password && errors.password && (
              <Text style={styles.error}>{errors.password}</Text>
            )}
            <TouchableOpacity
              style={styles.button}
              onPress={submitForm}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Log In</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.switchButton}
              onPress={() => navigation.navigate("Register")}
              disabled={isSubmitting}
            >
              <Text style={styles.switchText}>New here? Create an account</Text>
            </TouchableOpacity>
          </>
        )}
      </Formik>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
    backgroundColor: colors.canvas,
  },
  brandMark: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: colors.navy,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 18,
    transform: [{ rotate: "-8deg" }],
  },
  brandMarkText: {
    color: colors.paper,
    fontSize: 22,
    fontWeight: "800",
    transform: [{ rotate: "8deg" }],
  },
  kicker: {
    color: colors.blue,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 1.8,
    textAlign: "center",
  },
  title: {
    color: colors.red,
    fontSize: 28,
    lineHeight: 38,
    fontWeight: "800",
    marginTop: 8,
    marginBottom: 8,
    textAlign: "center",
  },
  subtitle: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 26,
    textAlign: "center",
  },
  input: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.control,
    padding: 15,
    marginBottom: 14,
    fontSize: 16,
    color: colors.ink,
    ...shadow,
    shadowOpacity: 0.06,
  },
  error: { color: colors.red, fontSize: 13, marginTop: -8, marginBottom: 8 },
  button: {
    backgroundColor: colors.navy,
    borderRadius: radii.control,
    padding: 16,
    alignItems: "center",
    ...shadow,
  },
  buttonText: { color: colors.paper, fontSize: 16, fontWeight: "800" },
  switchButton: { padding: 14, alignItems: "center" },
  switchText: { color: colors.blue, fontSize: 14, fontWeight: "800" },
});
