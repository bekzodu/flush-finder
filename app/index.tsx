import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { Colors } from '@/constants/Colors';
import { useAuth } from '@/contexts/AuthContext';
import { useColorScheme } from '@/hooks/useColorScheme';
import { Redirect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, StyleSheet, View } from 'react-native';

export default function Index() {
  const { user, loading } = useAuth();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  
  // Animation for loading screen
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;

  console.log('🏠 INDEX DEBUG: Index component rendered');
  console.log('🏠 INDEX DEBUG: Loading state:', loading);
  console.log('🏠 INDEX DEBUG: User state:', user?.uid || 'null');
  console.log('🏠 INDEX DEBUG: Auth context values:', { hasUser: !!user, isLoading: loading });

  useEffect(() => {
    console.log('🏠 INDEX DEBUG: User effect triggered, user:', user?.uid || 'null');
  }, [user]);

  useEffect(() => {
    console.log('🏠 INDEX DEBUG: Loading effect triggered, loading:', loading);
  }, [loading]);

  useEffect(() => {
    if (loading) {
      // Start loading animation
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }),
      ]).start();
    }
  }, [loading, fadeAnim, scaleAnim]);

  // Show enhanced loading screen while checking authentication
  if (loading) {
    console.log('🏠 INDEX DEBUG: Showing loading screen');
    return (
      <ThemedView style={[styles.container, { backgroundColor: colors.background }]}>
        <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
        
        <Animated.View 
          style={[
            styles.loadingContent,
            {
              opacity: fadeAnim,
              transform: [{ scale: scaleAnim }]
            }
          ]}
        >
          {/* App Icon/Logo */}
          <View style={[styles.logoContainer, { backgroundColor: colors.primary }]}>
            <ThemedText style={styles.logoText} lightColor="#fff" darkColor="#fff">
              🚽
            </ThemedText>
          </View>
          
          {/* App Name */}
          <ThemedText style={[styles.appName, { color: colors.primary }]}>
            RestStop
          </ThemedText>
          
          {/* Loading Indicator */}
          <View style={styles.loadingIndicatorContainer}>
            <ActivityIndicator 
              size="large" 
              color={colors.primary} 
              style={styles.spinner}
            />
            <ThemedText style={[styles.loadingText, { color: colors.text }]}>
              Checking your session...
            </ThemedText>
          </View>
          
          {/* Tagline */}
          <ThemedText style={[styles.tagline, { color: colors.text, opacity: 0.7 }]}>
            Your bathroom buddy is loading
          </ThemedText>
        </Animated.View>
      </ThemedView>
    );
  }

  // Redirect based on authentication state
  if (user) {
    console.log('🏠 INDEX DEBUG: User authenticated, redirecting to tabs');
    // User is logged in, go to tabs
    return <Redirect href="/(tabs)" />;
  } else {
    console.log('🏠 INDEX DEBUG: User not authenticated, redirecting to welcome');
    // User is not logged in, go to welcome
    return <Redirect href="/welcome" />;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
  logoText: {
    fontSize: 50,
  },
  appName: {
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 40,
    letterSpacing: 1,
  },
  loadingIndicatorContainer: {
    alignItems: 'center',
    marginBottom: 30,
  },
  spinner: {
    marginBottom: 15,
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '500',
  },
  tagline: {
    fontSize: 14,
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
