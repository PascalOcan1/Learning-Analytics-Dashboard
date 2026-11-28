import React from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Formik } from "formik";
import * as Yup from "yup";
import { api } from "../api/client";
import { colors, radii, shadow } from "../theme";

const registerSchema = Yup.object({
  firstName: Yup.string().trim().required("First name is required"),
  lastName: Yup.string().trim().required("Last name is required"),
  email: Yup.string()
    .trim()
    .email("Enter a valid email")
    .required("Email is required"),
  password: Yup.string()
    .min(8, "Use at least 8 characters")
    .required("Password is required"),
  confirmPassword: Yup.string()
    .oneOf([Yup.ref("password")], "Passwords do not match")
    .required("Confirm your password"),
});

export default function RegisterScreen({ navigation }) {
  const handleRegister = async ({ firstName, lastName, email, password }) => {
    try {
      const { token, user } = await api.register(
        firstName.trim(),
        lastName.trim(),
        email.trim(),
        password,
      );
      await AsyncStorage.setItem("authToken", token);
      await AsyncStorage.setItem("authUser", JSON.stringify(user));
      Alert.alert(
        "Account created",
        `Welcome, ${user.first_name}. Your student account was saved successfully.`,
        [{ text: "Continue", onPress: () => navigation.replace("MainTabs") }],
        { cancelable: false },
      );
    } catch (err) {
      Alert.alert("Registration failed", err.message);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.brandMark}>
        <Text style={styles.brandMarkText}>LA</Text>
      </View>
      <Text style={styles.kicker}>GET STARTED</Text>
      <Text style={styles.title}>Create your account</Text>
      <Text style={styles.subtitle}>Join Learning Analytics</Text>
      <Formik
        initialValues={{
          firstName: "",
          lastName: "",
          email: "",
          password: "",
          confirmPassword: "",
        }}
        validationSchema={registerSchema}
        onSubmit={handleRegister}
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
            {[
              ["firstName", "First name"],
              ["lastName", "Last name"],
            ].map(([field, placeholder]) => (
              <React.Fragment key={field}>
                <TextInput
                  style={styles.input}
                  placeholder={placeholder}
                  value={values[field]}
                  onChangeText={handleChange(field)}
                  onBlur={handleBlur(field)}
                />
                {touched[field] && errors[field] && (
                  <Text style={styles.error}>{errors[field]}</Text>
                )}
              </React.Fragment>
            ))}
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
              placeholder="Password (8+ characters)"
              secureTextEntry
              value={values.password}
              onChangeText={handleChange("password")}
              onBlur={handleBlur("password")}
            />
            {touched.password && errors.password && (
              <Text style={styles.error}>{errors.password}</Text>
            )}
            <TextInput
              style={styles.input}
              placeholder="Confirm password"
              secureTextEntry
              value={values.confirmPassword}
              onChangeText={handleChange("confirmPassword")}
              onBlur={handleBlur("confirmPassword")}
            />
            {touched.confirmPassword && errors.confirmPassword && (
              <Text style={styles.error}>{errors.confirmPassword}</Text>
            )}
            <Text style={styles.note}>
              New accounts are created as students. A teacher or administrator
              must enroll you in a course.
            </Text>
            <TouchableOpacity
              style={styles.button}
              onPress={submitForm}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Create Account</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.switchButton}
              onPress={() => navigation.navigate("Login")}
              disabled={isSubmitting}
            >
              <Text style={styles.switchText}>
                Already have an account? Log in
              </Text>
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
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: colors.navy,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 14,
    transform: [{ rotate: "-8deg" }],
  },
  brandMarkText: {
    color: colors.paper,
    fontSize: 18,
    fontWeight: "800",
    transform: [{ rotate: "8deg" }],
  },
  kicker: {
    color: colors.blue,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.8,
    textAlign: "center",
  },
  title: {
    color: colors.ink,
    fontSize: 28,
    fontWeight: "800",
    textAlign: "center",
    marginTop: 7,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 15,
    marginBottom: 28,
    textAlign: "center",
  },
  input: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.control,
    padding: 14,
    marginBottom: 14,
    fontSize: 16,
    color: colors.ink,
    ...shadow,
    shadowOpacity: 0.06,
  },
  error: { color: colors.red, fontSize: 13, marginTop: -8, marginBottom: 8 },
  note: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 14,
    textAlign: "center",
  },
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
