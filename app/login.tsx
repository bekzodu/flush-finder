import { Colors } from '@/constants/Colors';
import { useAuth } from '@/contexts/AuthContext';
import { useColorScheme } from '@/hooks/useColorScheme';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';

const { width } = Dimensions.get('window');

export default function LoginScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { signIn, user } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [currentStep, setCurrentStep] = useState<'email' | 'password'>('email');
  const [loading, setLoading] = useState(false);
  
  const fadeAnimation = useRef(new Animated.Value(0)).current;
  const slideAnimation = useRef(new Animated.Value(50)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnimation, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnimation, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Navigate when user becomes authenticated
  useEffect(() => {
    console.log('🔐 LOGIN DEBUG: User state changed:', user?.uid || 'null');
    if (user) {
      console.log('🔐 LOGIN DEBUG: User authenticated, navigating to tabs');
      setLoading(false);
      // Navigate directly to tabs when user is authenticated
      router.replace('/(tabs)');
    }
  }, [user]);

  const handleEmailContinue = () => {
    if (!email.trim()) {
      Alert.alert('Email Required', 'Please enter your email address to continue.');
      return;
    }
    
    if (!email.includes('@')) {
      Alert.alert('Invalid Email', 'Please enter a valid email address.');
      return;
    }
    
    setCurrentStep('password');
  };

  const handleLogin = async () => {
    if (!password.trim()) {
      Alert.alert('Password Required', 'Please enter your password to sign in.');
      return;
    }

    setLoading(true);
    
    try {
      await signIn(email, password);
      // Navigation will be handled automatically by the auth state change in index.tsx
      // Don't set loading to false here - let the useEffect handle it when user state changes
    } catch (error) {
      Alert.alert('Login Failed', error instanceof Error ? error.message : 'Something went wrong. Please try again!');
      setLoading(false); // Only reset loading on error
    }
  };

  const handleBack = () => {
    if (currentStep === 'password') {
      setCurrentStep('email');
      setPassword(''); // Clear password when going back
    } else {
      router.back();
    }
  };

  const handleForgotPassword = () => {
    Alert.alert('Forgot Password?', 'Password reset feature coming soon! 🔐');
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      
      <KeyboardAvoidingView 
        style={styles.keyboardView} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView 
          style={styles.scrollView} 
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Back Button */}
          <View style={styles.backButtonContainer}>
            <TouchableOpacity style={styles.backButton} onPress={handleBack} activeOpacity={0.7}>
              <Text style={styles.backButtonText}>← Back</Text>
            </TouchableOpacity>
          </View>

          <Animated.View 
            style={[
              styles.content,
              {
                opacity: fadeAnimation,
                transform: [{ translateY: slideAnimation }]
              }
            ]}
          >
            {/* Email Step */}
            {currentStep === 'email' && (
              <View style={styles.stepContainer}>
                <Text style={styles.emojiIcon}>🧻</Text>
                
                <View style={styles.inputContainer}>
                  <TextInput
                    style={styles.input}
                    placeholder="Email address"
                    placeholderTextColor="#999"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoFocus
                  />
                </View>

                <TouchableOpacity 
                  style={styles.continueButton}
                  onPress={handleEmailContinue}
                  activeOpacity={0.8}
                >
                  <Text style={styles.continueButtonText}>Continue</Text>
                </TouchableOpacity>

                <View style={styles.dividerContainer}>
                  <Text style={styles.dividerText}>OR</Text>
                </View>

                <TouchableOpacity 
                  style={styles.socialButton}
                  onPress={() => Alert.alert('Coming Soon!', 'Google Sign-In is coming soon! 🚀')}
                  activeOpacity={0.8}
                >
                  <Image 
                    source={require('@/assets/images/google-logo.png')} 
                    style={styles.socialIcon}
                    resizeMode="contain"
                  />
                  <Text style={styles.socialButtonText}>Login with Google</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={styles.socialButton}
                  onPress={() => Alert.alert('Coming Soon!', 'Apple Sign-In is coming soon! 🍎')}
                  activeOpacity={0.8}
                >
                  <Image 
                    source={require('@/assets/images/apple-logo.png')} 
                    style={[styles.socialIcon, { tintColor: '#000' }]}
                    resizeMode="contain"
                  />
                  <Text style={styles.socialButtonText}>Login with Apple</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Password Step */}
            {currentStep === 'password' && (
              <View style={styles.stepContainer}>
                <View style={styles.emailDisplayContainer}>
                  <Text style={styles.emailDisplayText}>{email}</Text>
                </View>

                <View style={styles.inputContainer}>
                  <View style={styles.passwordInputContainer}>
                    <TextInput
                      style={styles.passwordInput}
                      placeholder="Password"
                      placeholderTextColor="#999"
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPassword}
                      autoFocus
                    />
                    <TouchableOpacity 
                      style={styles.toggleButton}
                      onPress={() => setShowPassword(!showPassword)}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.toggleButtonText}>
                        {showPassword ? '🙈' : '👁️'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <TouchableOpacity 
                  style={styles.continueButton}
                  onPress={handleLogin}
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  <Text style={styles.continueButtonText}>
                    {loading ? 'Signing In...' : 'Sign In'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={styles.forgotPasswordButton}
                  onPress={handleForgotPassword}
                  activeOpacity={0.7}
                >
                  <Text style={styles.forgotPasswordText}>Forgot password?</Text>
                </TouchableOpacity>
              </View>
            )}
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#2563eb', // Primary blue from Colors.ts
  },
  keyboardView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  backButtonContainer: {
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  backButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  content: {
    flex: 1,
    paddingHorizontal: 32,
    justifyContent: 'center',
    minHeight: 500,
  },
  stepContainer: {
    alignItems: 'center',
    width: '100%',
  },
  emojiIcon: {
    fontSize: 72,
    marginBottom: 40,
  },
  emailDisplayContainer: {
    marginBottom: 24,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#e9ecef',
    borderRadius: 8,
    alignSelf: 'stretch',
  },
  emailDisplayText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    fontWeight: '500',
  },
  inputContainer: {
    width: '100%',
    marginBottom: 24,
  },
  input: {
    width: '100%',
    paddingVertical: 18,
    paddingHorizontal: 20,
    fontSize: 16,
    borderWidth: 2,
    borderColor: '#e1e5e9',
    borderRadius: 50,
    backgroundColor: '#fff',
    textAlign: 'center',
    fontWeight: '500',
  },
  passwordInputContainer: {
    position: 'relative',
    width: '100%',
  },
  passwordInput: {
    width: '100%',
    paddingVertical: 18,
    paddingHorizontal: 20,
    paddingRight: 60, // Make room for toggle button
    fontSize: 16,
    borderWidth: 2,
    borderColor: '#e1e5e9',
    borderRadius: 50,
    backgroundColor: '#fff',
    textAlign: 'center',
    fontWeight: '500',
  },
  toggleButton: {
    position: 'absolute',
    right: 20,
    top: '50%',
    transform: [{ translateY: -12 }],
    padding: 4,
  },
  toggleButtonText: {
    fontSize: 18,
  },
  continueButton: {
    width: '100%',
    backgroundColor: '#000',
    paddingVertical: 18,
    borderRadius: 50,
    alignItems: 'center',
    marginBottom: 32,
  },
  continueButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  dividerContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  dividerText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '500',
  },
  socialButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderWidth: 2,
    borderColor: '#e1e5e9',
    borderRadius: 50,
    backgroundColor: '#fff',
    marginBottom: 16,
  },
  socialButtonText: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
    marginLeft: 12,
  },
  socialIcon: {
    width: 20,
    height: 20,
  },
  forgotPasswordButton: {
    marginTop: 16,
    paddingVertical: 8,
  },
  forgotPasswordText: {
    fontSize: 14,
    color: 'white',
    fontWeight: '500',
    textAlign: 'center',
  },
});
