import { Colors } from '@/constants/Colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Dimensions,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';

const { width, height } = Dimensions.get('window');

// Funny reviews data
const funnyReviews = [
  {
    text: "This toilet saved my life during a spicy taco emergency! 🌮💨",
    author: "TacoTerror", 
    rating: "⭐⭐⭐⭐⭐",
    side: "left"
  },
  {
    text: "Finally found a 5-star bathroom! The toilet paper was softer than my pillow! 🧻✨",
    author: "PoopieMcFlush",
    rating: "⭐⭐⭐⭐⭐",
    side: "right"
  }
];

// Message Bubble Component
function MessageBubble({ review, animationDelay = 0 }: { review: typeof funnyReviews[0], animationDelay?: number }) {
  const bubbleAnimation = useRef(new Animated.Value(0)).current;
  const isLeft = review.side === "left";

  useEffect(() => {
    Animated.timing(bubbleAnimation, {
      toValue: 1,
      duration: 600,
      delay: animationDelay,
      useNativeDriver: true,
    }).start();
  }, [animationDelay]);

  return (
    <Animated.View 
      style={[
        styles.messageBubbleContainer,
        {
          alignSelf: isLeft ? 'flex-start' : 'flex-end',
          opacity: bubbleAnimation,
          transform: [
            {
              translateY: bubbleAnimation.interpolate({
                inputRange: [0, 1],
                outputRange: [-20, 0],
              }),
            },
            {
              rotate: isLeft ? '-6deg' : '6deg',
            },
          ],
        },
      ]}
    >
      {/* Tape pieces */}
      <View style={[styles.tape, styles.tapeLeft]} />
      <View style={[styles.tape, styles.tapeRight]} />
      
      <View style={[
        styles.messageBubble,
        isLeft ? styles.messageBubbleLeft : styles.messageBubbleRight
      ]}>
        {/* Message tail */}
        <View style={[
          styles.messageTail,
          isLeft ? styles.messageTailLeft : styles.messageTailRight
        ]} />
        
        <Text style={[
          styles.reviewText,
          { color: isLeft ? '#333' : 'white' }
        ]}>
          {review.text}
        </Text>
        
        <View style={styles.reviewFooter}>
          <Text style={[
            styles.reviewAuthor,
            { color: isLeft ? '#666' : 'rgba(255,255,255,0.8)' }
          ]}>
            {review.author}
          </Text>
          <Text style={styles.reviewRating}>
            {review.rating}
          </Text>
        </View>
      </View>
    </Animated.View>
  );
}

export default function WelcomeScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  
  const contentAnimation = useRef(new Animated.Value(0)).current;
  const emojiAnimation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(contentAnimation, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(emojiAnimation, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(emojiAnimation, {
            toValue: 0,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ),
    ]).start();
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      
      {/* Message Bubbles at Top */}
      <View style={styles.messageBubblesContainer}>
        {funnyReviews.map((review, index) => (
          <MessageBubble 
            key={index} 
            review={review} 
            animationDelay={index * 300}
          />
        ))}
      </View>

      {/* Main Content */}
      <Animated.View 
        style={[
          styles.content,
          {
            opacity: contentAnimation
          }
        ]}
      >
        {/* App Logo and Title */}
        <View style={styles.titleContainer}>
          <Animated.View style={{
            transform: [
              {
                translateY: emojiAnimation.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, -10],
                }),
              },
            ],
          }}>
            <Text style={styles.emojiTitle}>🚽💩</Text>
          </Animated.View>
          
          <Text style={styles.appTitle}>Flush Finder</Text>
          <Text style={styles.subtitle}>
            Your emergency toilet locator with{'\n'}brutally honest reviews
          </Text>
        </View>

        {/* Authentication Buttons */}
        <View style={styles.buttonContainer}>
          <Link href="/signup" asChild>
            <TouchableOpacity style={styles.getStartedButton} activeOpacity={0.8}>
              <Text style={styles.rocketEmoji}>🚀</Text>
              <Text style={styles.getStartedButtonText}>Get Started</Text>
            </TouchableOpacity>
          </Link>
          
          <TouchableOpacity style={styles.appleButton} activeOpacity={0.8}>
            <Image 
              source={require('@/assets/images/apple-logo.png')} 
              style={[styles.socialIcon, { tintColor: 'white' }]}
              resizeMode="contain"
            />
            <Text style={styles.appleButtonText}>Continue with Apple</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.googleButton} activeOpacity={0.8}>
            <Image 
              source={require('@/assets/images/google-logo.png')} 
              style={styles.socialIcon}
              resizeMode="contain"
            />
            <Text style={styles.googleButtonText}>Continue with Google</Text>
          </TouchableOpacity>

          {/* Login Link */}
          <View style={styles.loginContainer}>
            <Link href="/login" asChild>
              <TouchableOpacity activeOpacity={0.7}>
                <Text style={styles.loginLink}>
                  Already have an account? Login instead
                </Text>
              </TouchableOpacity>
            </Link>
          </View>

          {/* Fun Tagline */}
          <Text style={styles.tagline}>
            Because when nature calls, you need answers fast! 🏃‍♂️💨
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#2563eb', // Blue gradient background
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  messageBubblesContainer: {
    paddingTop: 32,
    paddingBottom: 16,
    paddingHorizontal: 8,
  },
  messageBubbleContainer: {
    marginBottom: 24,
    maxWidth: width * 0.75,
  },
  tape: {
    position: 'absolute',
    width: 32,
    height: 24,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 2,
    zIndex: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  tapeLeft: {
    top: -12,
    left: 16,
    transform: [{ rotate: '45deg' }],
  },
  tapeRight: {
    top: -12,
    right: 16,
    transform: [{ rotate: '-45deg' }],
  },
  messageBubble: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 8,
    maxWidth: width * 0.7,
  },
  messageBubbleLeft: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderBottomLeftRadius: 4,
  },
  messageBubbleRight: {
    backgroundColor: '#22c55e',
    borderBottomRightRadius: 4,
  },
  messageTail: {
    position: 'absolute',
    bottom: 0,
    width: 16,
    height: 16,
    transform: [{ rotate: '45deg' }],
  },
  messageTailLeft: {
    left: -2,
    backgroundColor: 'rgba(255,255,255,0.95)',
    transform: [{ rotate: '45deg' }, { translateX: -4 }, { translateY: 4 }],
  },
  messageTailRight: {
    right: -2,
    backgroundColor: '#22c55e',
    transform: [{ rotate: '45deg' }, { translateX: 4 }, { translateY: 4 }],
  },
  reviewText: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
    lineHeight: 18,
  },
  reviewFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reviewAuthor: {
    fontSize: 12,
    fontWeight: '700',
  },
  reviewRating: {
    fontSize: 12,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: -48, // Move content up
  },
  titleContainer: {
    alignItems: 'center',
    marginBottom: 48,
  },
  emojiTitle: {
    fontSize: 64,
    textAlign: 'center',
    marginBottom: 24,
  },
  appTitle: {
    fontSize: 36,
    fontWeight: '700',
    color: 'white',
    marginBottom: 16,
    textAlign: 'center',
    fontFamily: 'System',
  },
  subtitle: {
    fontSize: 18,
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    fontWeight: '700',
    lineHeight: 24,
    paddingHorizontal: 16,
  },
  buttonContainer: {
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
  },
  getStartedButton: {
    width: '100%',
    backgroundColor: 'white',
    paddingVertical: 18,
    paddingHorizontal: 24,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
    marginBottom: 12,
  },
  rocketEmoji: {
    fontSize: 18,
    marginRight: 8,
  },
  getStartedButtonText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#2563eb',
    letterSpacing: 0.5,
  },
  appleButton: {
    width: '100%',
    backgroundColor: 'rgba(0,0,0,0.9)',
    paddingVertical: 15,
    paddingHorizontal: 24,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.2)',
  },
  appleButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: 'white',
    marginLeft: 8,
  },
  googleButton: {
    width: '100%',
    backgroundColor: 'white',
    paddingVertical: 15,
    paddingHorizontal: 24,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e5e5e5',
  },
  googleButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333',
    marginLeft: 8,
  },
  socialIcon: {
    width: 20,
    height: 20,
  },
  loginContainer: {
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 16,
  },
  loginLink: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.8)',
    fontWeight: '700',
    textDecorationLine: 'underline',
    textDecorationColor: 'white',
  },
  tagline: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    fontWeight: '700',
    paddingTop: 16,
  },
});