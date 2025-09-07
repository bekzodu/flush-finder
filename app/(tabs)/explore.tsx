import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { Colors } from '@/constants/Colors';
import { useAuth } from '@/contexts/AuthContext';
import { useColorScheme } from '@/hooks/useColorScheme';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import {
  Alert,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View
} from 'react-native';

export default function ProfileScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { user, userData, signOutUser, loading } = useAuth();

  const handleSignOut = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Sign Out', 
          style: 'destructive',
          onPress: async () => {
            try {
              await signOutUser();
              router.replace('/welcome');
            } catch (error) {
              Alert.alert('Error', 'Failed to sign out. Please try again.');
            }
          }
        }
      ]
    );
  };

  const handleEditProfile = () => {
    router.push('/edit-profile');
  };

  const handleAddFunds = () => {
    Alert.alert('Add Funds', 'Payment integration coming soon...');
  };

  // Removed My Profile and List Bathroom actions per requirements

  const handleContactSupport = async () => {
    try {
      const email = 'bekxodu@gmail.com';
      const subject = 'Flush Finder - Customer Support Message';
      const body = `Hello Flush Finder Support Team,

I need assistance with:

[Please describe your issue here]

User Details:
- Name: ${userData?.firstName} ${userData?.lastName}
- Email: ${userData?.email}
- Platform: ${Platform.OS}

Thank you for your help!

Best regards,
${userData?.firstName}`;

      const mailtoUrl = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      
      const canOpen = await Linking.canOpenURL(mailtoUrl);
      
      if (canOpen) {
        await Linking.openURL(mailtoUrl);
      } else {
        // Fallback if no mail app is available
        Alert.alert(
          '📧 Email Support',
          `No mail app found. Please send an email to:\n\n${email}\n\nSubject: ${subject}`,
          [
            { text: 'Copy Email', onPress: () => {
              // Note: Clipboard functionality would require expo-clipboard
              Alert.alert('Email Address', email);
            }},
            { text: 'OK' }
          ]
        );
      }
    } catch (error) {
      console.error('Error opening mail app:', error);
      Alert.alert(
        '📧 Contact Support',
        'Unable to open mail app. Please contact support at bekxodu@gmail.com',
        [{ text: 'OK' }]
      );
    }
  };

  if (loading) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ThemedText>Loading...</ThemedText>
        </View>
      </ThemedView>
    );
  }

  if (!user || !userData) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ThemedText>Please log in to view your profile</ThemedText>
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={[styles.header, { backgroundColor: colors.primary }]}>
          <View style={styles.headerContent}>
            <View style={styles.profileEmojiContainer}>
              <ThemedText style={styles.profileEmoji}>👤</ThemedText>
            </View>
            <View style={styles.userInfo}>
              <ThemedText style={styles.welcomeText} lightColor="#fff" darkColor="#fff">
                WELCOME, {userData.firstName.toUpperCase()}!
              </ThemedText>
              <ThemedText style={styles.emailText} lightColor="#fff" darkColor="#fff">
                {userData.email}
              </ThemedText>
            </View>
          </View>
        </View>

        {/* Account Stats */}
        <View style={styles.statsContainer}>
          <View style={[styles.statCard, { backgroundColor: colors.warning }]}>
            <ThemedText style={styles.statLabel} lightColor="#000" darkColor="#000">
              MEMBERSHIP
            </ThemedText>
            <ThemedText style={styles.statValue} lightColor="#000" darkColor="#000">
              FREE
            </ThemedText>
          </View>
          
          <View style={[styles.statCard, { backgroundColor: colors.danger }]}>
            <ThemedText style={styles.statLabel} lightColor="#fff" darkColor="#fff">
              BALANCE
            </ThemedText>
            <ThemedText style={styles.statValue} lightColor="#fff" darkColor="#fff">
              $0.00
            </ThemedText>
          </View>
          
          <View style={[styles.statCard, { backgroundColor: colors.warning }]}>
            <ThemedText style={styles.statLabel} lightColor="#000" darkColor="#000">
              USES
            </ThemedText>
            <ThemedText style={styles.statValue} lightColor="#000" darkColor="#000">
              0
            </ThemedText>
          </View>
        </View>

        {/* Add Funds Button */}
        <TouchableOpacity 
          style={[styles.addFundsButton, { backgroundColor: colors.danger }]}
          onPress={handleAddFunds}
        >
          <ThemedText style={styles.addFundsText} lightColor="#fff" darkColor="#fff">
            💰 LOW BALANCE - ADD FUNDS NOW!
          </ThemedText>
        </TouchableOpacity>

        {/* Profile Info */}
        <View style={[styles.profileSection, { backgroundColor: colors.cardBackground, borderColor: colors.borderColor }]}>
          <ThemedText style={styles.sectionTitle}>
            📋 Profile Information
          </ThemedText>
          
          <View style={styles.profileDetails}>
            <View style={styles.profileRow}>
              <ThemedText style={styles.profileLabel}>Name:</ThemedText>
              <ThemedText style={styles.profileValue}>{userData.firstName} {userData.lastName}</ThemedText>
            </View>
            
            <View style={styles.profileRow}>
              <ThemedText style={styles.profileLabel}>Email:</ThemedText>
              <ThemedText style={styles.profileValue}>{userData.email}</ThemedText>
            </View>
            
            <View style={styles.profileRow}>
              <ThemedText style={styles.profileLabel}>Best Bathroom Time:</ThemedText>
              <ThemedText style={styles.profileValue}>{userData.bestBathroomTime}</ThemedText>
            </View>
            
            <View style={styles.profileRow}>
              <ThemedText style={styles.profileLabel}>Daily Visits:</ThemedText>
              <ThemedText style={styles.profileValue}>{userData.dailyVisits}</ThemedText>
            </View>
            
            <View style={styles.profileRow}>
              <ThemedText style={styles.profileLabel}>Age:</ThemedText>
              <ThemedText style={styles.profileValue}>{userData.age} years old</ThemedText>
            </View>
            
            <View style={styles.profileRow}>
              <ThemedText style={styles.profileLabel}>Member Since:</ThemedText>
              <ThemedText style={styles.profileValue}>
                {new Date(userData.createdAt).toLocaleDateString()}
              </ThemedText>
            </View>
          </View>

          <TouchableOpacity 
            style={[styles.editButton, { backgroundColor: colors.primary }]}
            onPress={handleEditProfile}
          >
            <ThemedText style={styles.editButtonText} lightColor="#fff" darkColor="#fff">
              ✏️ EDIT PROFILE
            </ThemedText>
          </TouchableOpacity>
        </View>

        {/* Action Buttons removed per requirements */}

        {/* Sign Out Button */}
        <TouchableOpacity 
          style={[styles.signOutButton, { backgroundColor: colors.cardBackground, borderColor: colors.danger }]}
          onPress={handleSignOut}
        >
          <ThemedText style={[styles.signOutText, { color: colors.danger }]}>
            🚪 SIGN OUT
          </ThemedText>
        </TouchableOpacity>

        {/* Contact Support Button */}
        <TouchableOpacity 
          style={[styles.contactSupportButton, { backgroundColor: colors.cardBackground, borderColor: colors.borderColor }]}
          onPress={handleContactSupport}
        >
          <ThemedText style={styles.contactSupportText}>
            💬 CONTACT SUPPORT
          </ThemedText>
        </TouchableOpacity>

        {/* Footer */}
        <View style={styles.footer}>
          <ThemedText style={styles.footerText}>
            Thanks for using RestStop!
          </ThemedText>
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 90 : 70,
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 5,
    borderBottomColor: 'black',
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  profileEmojiContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: 'white',
    marginRight: 15,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileEmoji: {
    fontSize: 24,
    textAlign: 'center',
    lineHeight: 28,
  },
  userInfo: {
    flex: 1,
  },
  welcomeText: {
    fontSize: 20,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  emailText: {
    fontSize: 14,
    marginTop: 4,
  },
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 15,
    marginTop: 20,
    gap: 10,
  },
  statCard: {
    flex: 1,
    padding: 15,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  statValue: {
    fontSize: 16,
    fontWeight: 'bold',
    marginTop: 4,
  },
  addFundsButton: {
    margin: 15,
    paddingVertical: 15,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
  },
  addFundsText: {
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  profileSection: {
    margin: 15,
    padding: 20,
    borderRadius: 12,
    borderWidth: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20,
  },
  profileDetails: {
    gap: 12,
    marginBottom: 20,
  },
  profileRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  profileLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    flex: 1,
  },
  profileValue: {
    fontSize: 14,
    flex: 1,
    textAlign: 'right',
  },
  editButton: {
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  actionButtons: {
    flexDirection: 'row',
    paddingHorizontal: 15,
    gap: 10,
    marginBottom: 20,
  },
  actionButton: {
    flex: 1,
    padding: 20,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIcon: {
    fontSize: 20,
    marginBottom: 8,
    lineHeight: 24,
  },
  actionText: {
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  signOutButton: {
    marginHorizontal: 15,
    paddingVertical: 15,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    marginBottom: 15,
  },
  signOutText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  contactSupportButton: {
    marginHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
    marginBottom: 30,
  },
  contactSupportText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  footer: {
    alignItems: 'center',
    paddingBottom: 30,
    paddingHorizontal: 20,
  },
  footerText: {
    fontSize: 14,
    fontStyle: 'italic',
    textAlign: 'center',
  },
});

