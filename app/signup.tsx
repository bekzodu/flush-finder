import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { auth } from '@/config/firebase';
import { Colors } from '@/constants/Colors';
import { useAuth } from '@/contexts/AuthContext';
import { useColorScheme } from '@/hooks/useColorScheme';
import { Link, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { fetchSignInMethodsForEmail } from 'firebase/auth';
import React, { useState } from 'react';
import {
  Alert,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';

const { width } = Dimensions.get('window');

interface FormData {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
  bestBathroomTime: string;
  dailyVisits: string;
  age: string;
}

const steps = [
  {
    id: 1,
    title: "What should we call you?",
    subtitle: "For personalized toilet recommendations",
    fields: ['firstName']
  },
  {
    id: 2,
    title: "What's your last name?",
    subtitle: "We'll use this to send you bathroom alerts (seriously)",
    fields: ['lastName']
  },
  {
    id: 3,
    title: "What's your email?",
    subtitle: "We'll send you the best bathroom discoveries!",
    fields: ['email']
  },
  {
    id: 4,
    title: "Create a password",
    subtitle: "Keep your account secure",
    fields: ['password']
  },
  {
    id: 5,
    title: "Confirm your password",
    subtitle: "Make sure it matches",
    fields: ['confirmPassword']
  },
  {
    id: 6,
    title: "When do you usually need the bathroom?",
    subtitle: "Help us personalize your experience",
    fields: ['bestBathroomTime']
  },
  {
    id: 7,
    title: "How many times per day?",
    subtitle: "This helps us find the best locations for you",
    fields: ['dailyVisits']
  },
  {
    id: 8,
    title: "What's your age?",
    subtitle: "Optional - helps us improve our recommendations",
    fields: ['age']
  }
];

export default function SignUpScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { signUp, user } = useAuth();

  // Navigate when user becomes authenticated
  React.useEffect(() => {
    if (user) {
      console.log('🔐 SIGNUP DEBUG: User authenticated, navigating to tabs');
      router.replace('/(tabs)');
    }
  }, [user]);

  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<FormData>({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
    bestBathroomTime: '',
    dailyVisits: '',
    age: '',
  });

  const [loading, setLoading] = useState(false);
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [emailCheckError, setEmailCheckError] = useState<string | null>(null);

  // Email existence check using Firebase Auth only
  const checkEmailTaken = async (rawEmail: string): Promise<boolean> => {
    const email = rawEmail.trim().toLowerCase();
    const methods = await fetchSignInMethodsForEmail(auth, email);
    return Array.isArray(methods) && methods.length > 0;
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    if (field === 'email' && emailCheckError) {
      setEmailCheckError(null);
    }
  };

  const validateCurrentStep = (): boolean => {
    const currentStepData = steps[currentStep - 1];
    const field = currentStepData.fields[0];
    
    switch (field) {
      case 'firstName':
      case 'lastName':
        return formData[field].trim() !== '';
      case 'email':
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(formData.email);
      case 'password':
        return formData.password.length >= 6;
      case 'confirmPassword':
        return formData.password === formData.confirmPassword;
      case 'bestBathroomTime':
      case 'dailyVisits':
      case 'age':
        // These are optional, so always return true
        return true;
      default:
        return true;
    }
  };

  const getValidationMessage = (): string => {
    const currentStepData = steps[currentStep - 1];
    const field = currentStepData.fields[0];
    
    switch (field) {
      case 'firstName':
        return 'Please enter your first name';
      case 'lastName':
        return 'Please enter your last name';
      case 'email':
        return 'Please enter a valid email address';
      case 'password':
        return 'Password must be at least 6 characters';
      case 'confirmPassword':
        return 'Passwords don\'t match';
      default:
        return 'Please complete this field';
    }
  };

  const nextStep = async () => {
    if (!validateCurrentStep()) {
      Alert.alert('Please complete this step', getValidationMessage());
      return;
    }

    const fieldToAdvance = steps[currentStep - 1].fields[0];

    if (fieldToAdvance === 'email') {
      try {
        setCheckingEmail(true);
        setEmailCheckError(null);
        const emailToCheck = formData.email.trim().toLowerCase();
        const taken = await checkEmailTaken(emailToCheck);
        if (taken) {
          setEmailCheckError('An account with this email already exists. Please log in instead.');
          return; // Block advance
        }
      } catch (err: any) {
        const code = err?.code as string | undefined;
        if (code === 'auth/invalid-email') {
          setEmailCheckError('Please enter a valid email address.');
        } else if (code === 'auth/network-request-failed') {
          setEmailCheckError('Network error. Please check your connection and try again.');
        } else {
          setEmailCheckError('Could not verify email right now. Please try again.');
        }
        return; // Block advance on errors too
      } finally {
        setCheckingEmail(false);
      }
    }

    if (currentStep < steps.length) {
      setCurrentStep(currentStep + 1);
    } else {
      handleSignUp();
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    } else {
      router.back();
    }
  };

  const handleSignUp = async () => {
    setLoading(true);
    try {
      // Fallback: ensure email isn't taken right before creating
      const takenNow = await checkEmailTaken(formData.email);
      if (takenNow) {
        setEmailCheckError('An account with this email already exists. Please log in instead.');
        setCurrentStep(3); // Go back to email step
        setLoading(false);
        return;
      }

      await signUp(formData.email, formData.password, {
        firstName: formData.firstName,
        lastName: formData.lastName,
        bestBathroomTime: formData.bestBathroomTime || 'Not specified',
        dailyVisits: formData.dailyVisits || 'Not specified',
        age: formData.age || 'Not specified',
      });
      
      Alert.alert('Welcome!', 'Your account has been created successfully! Time to find your perfect potty! 🎉');
      // Navigation will be handled by useEffect when user state changes
    } catch (error) {
      Alert.alert('Error', error instanceof Error ? error.message : 'Something went wrong creating your account. Please try again!');
    } finally {
      setLoading(false);
    }
  };

  const getProgressPercentage = () => {
    return (currentStep / steps.length) * 100;
  };

  const getPlaceholder = () => {
    const currentStepData = steps[currentStep - 1];
    const field = currentStepData.fields[0];
    
    switch (field) {
      case 'firstName':
        return 'Enter your name';
      case 'lastName':
        return 'Enter your last name';
      case 'email':
        return 'your.email@example.com';
      case 'password':
        return 'Password (6+ characters)';
      case 'confirmPassword':
        return 'Confirm password';
      case 'bestBathroomTime':
        return 'Morning, afternoon, evening...';
      case 'dailyVisits':
        return '3-5 times, 5-7 times...';
      case 'age':
        return 'Your age (optional)';
      default:
        return '';
    }
  };

  const getInputProps = () => {
    const currentStepData = steps[currentStep - 1];
    const field = currentStepData.fields[0];
    
    switch (field) {
      case 'email':
        return {
          keyboardType: 'email-address' as const,
          autoCapitalize: 'none' as const,
          autoComplete: 'email' as const,
        };
      case 'password':
      case 'confirmPassword':
        return {
          secureTextEntry: true,
          autoComplete: 'password' as const,
        };
      case 'age':
        return {
          keyboardType: 'numeric' as const,
        };
      default:
        return {};
    }
  };

  const currentStepData = steps[currentStep - 1];
  const currentField = currentStepData.fields[0];
  const currentValue = formData[currentField as keyof FormData];

  return (
    <ThemedView style={styles.container}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      
      <KeyboardAvoidingView 
        style={styles.keyboardView} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Back Button and Progress Indicator */}
        <View style={styles.progressContainer}>
          <TouchableOpacity 
            style={styles.backButton} 
            onPress={prevStep}
            activeOpacity={0.7}
          >
            <ThemedText style={styles.backButtonText} lightColor="#fff" darkColor="#fff">
              ← Back
            </ThemedText>
          </TouchableOpacity>
          
          <View style={styles.progressDots}>
            {steps.map((_, index) => (
              <View
                key={index}
                style={[
                  styles.progressDot,
                  {
                    backgroundColor: index < currentStep 
                      ? colors.primary 
                      : index === currentStep - 1 
                        ? colors.primary 
                        : colors.icon + '30'
                  }
                ]}
              />
            ))}
          </View>
        </View>

        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
          <View style={styles.content}>
            <View style={styles.textContainer}>
              <ThemedText style={styles.title}>
                {currentStepData.title}
              </ThemedText>
              <ThemedText style={styles.subtitle}>
                {currentStepData.subtitle}
              </ThemedText>
            </View>

            <View style={styles.inputContainer}>
              <TextInput
                style={[
                  styles.input,
                  { 
                    backgroundColor: colors.inputBackground,
                    borderColor: colors.borderColor,
                    color: colors.text
                  }
                ]}
                placeholder={getPlaceholder()}
                placeholderTextColor={colors.icon}
                value={currentValue}
                onChangeText={(value) => handleInputChange(currentField, value)}
                autoFocus
                {...getInputProps()}
              />
              {currentField === 'email' && !!emailCheckError && (
                <View style={styles.inlineErrorContainer}>
                  <ThemedText style={styles.inlineErrorText}>
                    {emailCheckError}
                  </ThemedText>
                  <Link href="/login" asChild>
                    <TouchableOpacity>
                      <ThemedText style={[styles.linkText, { color: colors.primary }]}>
                        Login Instead
                      </ThemedText>
                    </TouchableOpacity>
                  </Link>
                </View>
              )}
            </View>
          </View>
        </ScrollView>

        <View style={styles.buttonContainer}>
          <TouchableOpacity 
            style={[
              styles.continueButton, 
              { 
                backgroundColor: colors.primary,
                opacity: (loading || checkingEmail) ? 0.7 : 1
              }
            ]}
            onPress={nextStep}
            disabled={loading || checkingEmail}
          >
            <ThemedText style={styles.continueButtonText} lightColor="#fff" darkColor="#fff">
              {loading ? 'Creating Account...' :
               (currentField === 'email' && checkingEmail) ? 'Checking...' :
               currentStep === steps.length ? 'Create Account' : 'Continue'}
            </ThemedText>
          </TouchableOpacity>
          
          {currentStep === 1 && (
            <View style={styles.loginPrompt}>
              <ThemedText style={styles.promptText}>
                Already have an account?
              </ThemedText>
              <Link href="/login" asChild>
                <TouchableOpacity>
                  <ThemedText style={[styles.linkText, { color: 'white' }]}>
                    Login Instead
                  </ThemedText>
                </TouchableOpacity>
              </Link>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  progressContainer: {
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 16,
  },
  backButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  progressDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 60,
    alignItems: 'center',
  },
  textContainer: {
    alignItems: 'center',
    marginBottom: 60,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 32,
    color: 'white',
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    opacity: 0.7,
    lineHeight: 22,
  },
  inputContainer: {
    width: '100%',
    maxWidth: 400,
  },
  input: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 2,
    fontSize: 16,
    textAlign: 'left',
  },
  buttonContainer: {
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 20,
  },
  continueButton: {
    paddingVertical: 16,
    paddingHorizontal: 30,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
    marginBottom: 20,
  },
  continueButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  loginPrompt: {
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  promptText: {
    fontSize: 14,
    color: 'white',
    textAlign: 'center',
  },
  linkText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  inlineErrorContainer: {
    marginTop: 8,
    gap: 6,
  },
  inlineErrorText: {
    fontSize: 14,
    color: '#ff6b6b',
  },
});
