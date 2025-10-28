import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Switch,
  ScrollView,
  Platform,
} from "react-native";
import { useAppStore } from "../lib/store";
import * as Haptics from "expo-haptics";

export default function Settings() {
  const soundEnabled = useAppStore((state) => state.soundEnabled);
  const setSoundEnabled = useAppStore((state) => state.setSoundEnabled);
  const theme = useAppStore((state) => state.theme);
  const setTheme = useAppStore((state) => state.setTheme);
  const [isEnabled, setIsEnabled] = useState(soundEnabled);

  useEffect(() => {
    setIsEnabled(soundEnabled);
  }, [soundEnabled]);

  const handleSoundToggle = async (value: boolean) => {
    setIsEnabled(value);
    setSoundEnabled(value);

    if (Platform.OS !== "web") {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  const handleThemeToggle = async (value: boolean) => {
    setTheme(value ? "dark" : "light");

    if (Platform.OS !== "web") {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  const isDark = theme === "dark";
  const colors = {
    background: isDark ? "#000000" : "#FFFFFF",
    text: isDark ? "#FFFFFF" : "#000000",
    textSecondary: isDark ? "#A0A0A0" : "#666666",
    border: isDark ? "#38383A" : "#E5E5EA",
    cardBackground: isDark ? "#1C1C1E" : "#F5F5F5",
  };

  const styles = createStyles(colors);

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.sectionTitle}>Appearance</Text>

        <View style={styles.settingItem}>
          <View style={styles.settingInfo}>
            <Text style={styles.settingLabel}>Dark Mode</Text>
            <Text style={styles.settingDescription}>
              Use dark theme across the app
            </Text>
          </View>
          <Switch
            style={styles.switch}
            trackColor={{ false: "#767577", true: "#81c784" }}
            thumbColor={isDark ? "#4CAF50" : "#f4f3f4"}
            ios_backgroundColor="#3e3e3e"
            value={isDark}
            onValueChange={handleThemeToggle}
          />
        </View>

        <View style={styles.divider} />

        <Text style={styles.sectionTitle}>Audio Settings</Text>

        <View style={styles.settingItem}>
          <View style={styles.settingInfo}>
            <Text style={styles.settingLabel}>Click Sound</Text>
            <Text style={styles.settingDescription}>
              Enable sound when taking photos
            </Text>
          </View>
          <Switch
            style={styles.switch}
            trackColor={{ false: "#767577", true: "#81c784" }}
            thumbColor={isEnabled ? "#4CAF50" : "#f4f3f4"}
            ios_backgroundColor="#3e3e3e"
            value={isEnabled}
            onValueChange={handleSoundToggle}
          />
        </View>

        <View style={styles.divider} />

        <View style={styles.infoSection}>
          <Text style={styles.infoTitle}>About Receipt App</Text>
          <Text style={styles.infoText}>Version 1.0.0</Text>
          <Text style={styles.infoText}>
            A simple app to capture and organize receipt photos
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const createStyles = (colors: { background: string; text: string; textSecondary: string; border: string; cardBackground: string }) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 30,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: colors.text,
    marginBottom: 20,
  },
  settingItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 12,
    backgroundColor: colors.cardBackground,
    borderRadius: 12,
  },
  settingInfo: {
    flex: 1,
    marginRight: 12,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
    marginBottom: 4,
  },
  settingDescription: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  switch: {
    transform: [{ scaleX: 1.2 }, { scaleY: 1.2 }],
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 24,
  },
  infoSection: {
    paddingHorizontal: 12,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.text,
    marginBottom: 12,
  },
  infoText: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 8,
    lineHeight: 20,
  },
});
