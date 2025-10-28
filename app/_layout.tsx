import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAppStore } from "../lib/store";
import Toast from "react-native-toast-message";

export default function RootLayout() {
  const theme = useAppStore((state) => state.theme);
  const isDark = theme === "dark";
  
  return (
    <>
    <Tabs
      initialRouteName="gallery"
      screenOptions={{
        tabBarActiveTintColor: isDark ? "#FFFFFF" : "#000000",
        tabBarInactiveTintColor: isDark ? "#98989D" : "#8E8E93",
        tabBarStyle: {
          backgroundColor: isDark ? "#000000" : "#FFFFFF",
          borderTopWidth: 1,
          borderTopColor: isDark ? "#38383A" : "#E5E5EA",
        },
        headerStyle: {
          backgroundColor: isDark ? "#000000" : "#FFFFFF",
        },
        headerTintColor: isDark ? "#FFFFFF" : "#000000",
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          href: null, // Hide from tab bar
        }}
      />
      <Tabs.Screen
        name="gallery"
        options={{
          title: "Gallery",
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons 
              name={focused ? "images" : "images-outline"} 
              size={size} 
              color={color} 
            />
          ),
        }}
      />
      <Tabs.Screen
        name="photo"
        options={{
          title: "Photo",
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons 
              name={focused ? "camera" : "camera-outline"} 
              size={size} 
              color={color} 
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons 
              name={focused ? "settings" : "settings-outline"} 
              size={size} 
              color={color} 
            />
          ),
        }}
      />
    </Tabs>
    <Toast />
    </>
  );
}
