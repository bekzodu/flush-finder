import { ThemedText } from '@/components/ThemedText';
import { useAuth } from '@/contexts/AuthContext';
import { Redirect, Tabs } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';

import { HapticTab } from '@/components/HapticTab';
import { Colors } from '@/constants/Colors';
import { useColorScheme } from '@/hooks/useColorScheme';

// Custom tab bar icon component with fun styling
const CustomTabIcon = ({ emoji, label, focused }: { emoji: string; label: string; focused: boolean }) => {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  
  return (
    <View style={[styles.tabIconContainer, focused && styles.tabIconFocused]}>
      <View style={styles.emojiContainer}>
        <Text style={[styles.tabEmoji, focused && styles.tabEmojiFocused]}>
          {emoji}
        </Text>
      </View>
      <Text style={[
        styles.tabLabel, 
        { color: focused ? colors.primary : colors.tabIconDefault },
        focused && styles.tabLabelFocused
      ]}>
        {label}
      </Text>
    </View>
  );
};

// Custom tab bar with divider
const CustomTabBar = ({ state, descriptors, navigation }: any) => {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  return (
    <View style={[
      styles.customTabBar,
      { backgroundColor: colors.cardBackground, borderTopColor: colors.primary }
    ]}>
      <View style={styles.tabContainer}>
        {state.routes.map((route: any, index: number) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <React.Fragment key={route.key}>
              <HapticTab
                onPress={onPress}
                style={styles.tabButton}
              >
                {options.tabBarIcon({ focused: isFocused })}
              </HapticTab>
              
              {/* Add divider between tabs (but not after the last one) */}
              {index < state.routes.length - 1 && (
                <View style={[styles.tabDivider, { backgroundColor: '#000' }]} />
              )}
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
};

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { user, loading } = useAuth();

  // Show loading screen while checking authentication
  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
        <ThemedText style={{ marginTop: 10 }}>Loading...</ThemedText>
      </View>
    );
  }

  // Redirect to welcome if not authenticated
  if (!user) {
    return <Redirect href="/welcome" />;
  }

  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          tabBarIcon: ({ focused }) => (
            <CustomTabIcon 
              emoji="🚽" 
              label="Find One"
              focused={focused}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="social"
        options={{
          tabBarIcon: ({ focused }) => (
            <CustomTabIcon 
              emoji="💩" 
              label="Flush Feed"
              focused={focused}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          tabBarIcon: ({ focused }) => (
            <CustomTabIcon 
              emoji="👤" 
              label="My Profile"
              focused={focused}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  customTabBar: {
    borderTopWidth: 3,
    height: Platform.OS === 'ios' ? 90 : 70,
    paddingBottom: Platform.OS === 'ios' ? 25 : 10,
    paddingTop: 10,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: -2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 10,
  },
  tabContainer: {
    flexDirection: 'row',
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabDivider: {
    width: 2,
    height: '60%',
    marginHorizontal: 5,
  },
  tabIconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 12,
    minWidth: 60,
    minHeight: 55,
    transform: [{ scale: 1 }],
  },
  tabIconFocused: {
    backgroundColor: 'rgba(37, 99, 235, 0.15)',
    transform: [{ scale: 1.02 }],
    borderWidth: 1.5,
    borderColor: 'rgba(37, 99, 235, 0.4)',
  },
  emojiContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 32,
    marginBottom: 2,
  },
  tabEmoji: {
    fontSize: 22,
    lineHeight: 28,
    textAlign: 'center',
  },
  tabEmojiFocused: {
    fontSize: 24,
    lineHeight: 30,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  tabLabelFocused: {
    fontWeight: '800',
    fontSize: 11,
  },
});
