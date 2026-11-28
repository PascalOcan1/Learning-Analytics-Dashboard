import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { colors, radii, shadow } from "../theme";

const ANIMATION_DURATION = 2800;
const { width: screenWidth } = Dimensions.get("window");

const slides = [
  {
    kicker: "LEARNING ANALYTICS",
    title: "Make progress visible.",
    subtitle: "A clearer way to understand every learner's journey.",
    accent: "cobalt",
  },
  {
    kicker: "SEE THE SIGNALS",
    title: "Know what needs attention.",
    subtitle: "Bring scores, attendance, and engagement into one focused view.",
    accent: "coral",
  },
  {
    kicker: "MOVE FORWARD",
    title: "Turn insight into action.",
    subtitle: "Support every student with timely, thoughtful decisions.",
    accent: "green",
  },
];

export default function WelcomeScreen({ navigation }) {
  const [activeSlide, setActiveSlide] = useState(0);
  const carouselRef = useRef(null);
  const loginTriggered = useRef(false);
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.72)).current;
  const copyOpacity = useRef(new Animated.Value(0)).current;
  const copyY = useRef(new Animated.Value(18)).current;
  const lineWidth = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.sequence([
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 550,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 7,
          tension: 55,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(copyOpacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(copyY, {
          toValue: 0,
          duration: 500,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(lineWidth, {
          toValue: 1,
          duration: 1450,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: false,
        }),
      ]),
      Animated.delay(300),
    ]);

    animation.start(({ finished }) => {
      if (finished) return;
    });

    return () => animation.stop();
  }, [copyOpacity, copyY, lineWidth, logoOpacity, logoScale, navigation]);

  return (
    <View style={styles.screen}>
      <View style={styles.topShape} />
      <View style={styles.bottomShape} />

      <View style={styles.mainContent}>
        <Animated.View
          style={[
            styles.logo,
            { opacity: logoOpacity, transform: [{ scale: logoScale }] },
          ]}
        >
          <Text style={styles.logoText}>LA</Text>
        </Animated.View>

        <ScrollView
          ref={carouselRef}
          horizontal
          pagingEnabled
          bounces
          directionalLockEnabled
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.carouselContent}
          onMomentumScrollEnd={(event) => {
            setActiveSlide(
              Math.round(event.nativeEvent.contentOffset.x / screenWidth),
            );
          }}
          onScrollEndDrag={(event) => {
            const velocityX = event.nativeEvent.velocity?.x || 0;
            if (
              activeSlide === slides.length - 1 &&
              velocityX < 0 &&
              !loginTriggered.current
            ) {
              loginTriggered.current = true;
              navigation.replace("Login");
            }
          }}
          style={styles.carousel}
        >
          {slides.map((slide, index) => (
            <Animated.View
              key={slide.title}
              style={[
                styles.slide,
                { opacity: copyOpacity, transform: [{ translateY: copyY }] },
              ]}
            >
              <Text style={styles.kicker}>{slide.kicker}</Text>
              <Text style={styles.title}>{slide.title}</Text>
              <Text style={styles.subtitle}>{slide.subtitle}</Text>
              <View style={styles.progressTrack}>
                {index === 0 ? (
                  <Animated.View
                    style={[styles.progressFill, { flex: lineWidth }]}
                  />
                ) : (
                  <View
                    style={[
                      styles.progressFill,
                      { flex: 1, backgroundColor: colors[slide.accent] },
                    ]}
                  />
                )}
              </View>
            </Animated.View>
          ))}
        </ScrollView>
      </View>

      <View style={styles.dots}>
        {slides.map((slide, index) => (
          <View
            key={slide.title}
            style={[styles.dot, index === activeSlide && styles.activeDot]}
          />
        ))}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Skip welcome screen"
        onPress={() => navigation.replace("Login")}
        style={({ pressed }) => [styles.skip, pressed && styles.pressed]}
      >
        <Text style={styles.skipText}>Skip</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    backgroundColor: colors.canvas,
    padding: 28,
  },
  mainContent: {
    position: "absolute",
    top: "50%",
    left: 0,
    right: 0,
    alignItems: "center",
    marginTop: -150,
  },
  topShape: {
    position: "absolute",
    top: -72,
    right: -46,
    width: 220,
    height: 150,
    borderRadius: 44,
    backgroundColor: colors.coral,
    transform: [{ rotate: "18deg" }],
  },
  bottomShape: {
    position: "absolute",
    bottom: -90,
    left: -74,
    width: 240,
    height: 160,
    borderRadius: 46,
    backgroundColor: colors.blueSoft,
    transform: [{ rotate: "-18deg" }],
  },
  logo: {
    width: 104,
    height: 104,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 32,
    backgroundColor: colors.navy,
    transform: [{ rotate: "-8deg" }],
    ...shadow,
  },
  logoText: {
    color: colors.paper,
    fontFamily: "Poppins_800ExtraBold",
    fontSize: 34,
    transform: [{ rotate: "8deg" }],
  },
  carousel: { width: screenWidth, height: 190, marginTop: 28 },
  carouselContent: { width: screenWidth * slides.length },
  slide: { alignItems: "center", width: screenWidth, paddingHorizontal: 28 },
  kicker: {
    color: colors.blue,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 2,
  },
  title: {
    color: colors.ink,
    fontSize: 32,
    fontWeight: "800",
    marginTop: 8,
    textAlign: "center",
  },
  subtitle: {
    maxWidth: 290,
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
    textAlign: "center",
  },
  progressTrack: {
    width: 118,
    height: 5,
    flexDirection: "row",
    overflow: "hidden",
    borderRadius: radii.pill,
    backgroundColor: colors.paper,
    marginTop: 27,
  },
  progressFill: { backgroundColor: colors.coral, borderRadius: radii.pill },
  dots: { position: "absolute", bottom: 72, flexDirection: "row", gap: 7 },
  dot: {
    width: 7,
    height: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.paper,
  },
  activeDot: { width: 24, backgroundColor: colors.navy },
  skip: { position: "absolute", right: 26, bottom: 28, padding: 8 },
  skipText: { color: colors.blue, fontSize: 13, fontWeight: "800" },
  pressed: { opacity: 0.55 },
});
