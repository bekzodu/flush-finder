import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { Colors, Typography, Shadows } from '@/constants/Colors';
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
  const { user, userData, signOutUser, loading, addFunds } = useAuth();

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

  const [addingFunds, setAddingFunds] = React.useState(false);

  const handleAddFunds = () => {
    Alert.alert(
      '💰 Add Funds',
      'Choose an amount to add to your RestStop balance:',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: '$5.00', onPress: () => addFundsAmount(5.00) },
        { text: '$10.00', onPress: () => addFundsAmount(10.00) },
        { text: '$25.00', onPress: () => addFundsAmount(25.00) },
      ]
    );
  };

  const addFundsAmount = async (amount: number) => {
    if (!user) {
      Alert.alert('Not signed in', 'Please sign in again.');
      return;
    }

    try {
      setAddingFunds(true);
      await addFunds(amount);
      Alert.alert(
        '🎉 Funds Added!',
        `$${amount.toFixed(2)} has been added to your account! New balance: $${((userData?.balance || 0) + amount).toFixed(2)}`,
        [{ text: 'Awesome!' }]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to add funds. Please try again.');
    } finally {
      setAddingFunds(false);
    }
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
        {/* Modern Header */}
        <View style={[styles.modernHeader, { backgroundColor: colors.primary }, Shadows.large]}>
          <View style={styles.modernHeaderContent}>
            <View style={[styles.modernProfileAvatar, Shadows.medium]}>
              <ThemedText style={styles.modernProfileEmoji}>👤</ThemedText>
            </View>
            <View style={styles.modernUserInfo}>
              <ThemedText style={[styles.modernWelcomeText, { fontSize: Typography.sizes['2xl'], fontWeight: Typography.weights.bold }]} lightColor="#fff" darkColor="#fff">
                Welcome, {userData.firstName}!
              </ThemedText>
              <ThemedText style={[styles.modernEmailText, { fontSize: Typography.sizes.sm }]} lightColor="rgba(255,255,255,0.9)" darkColor="rgba(255,255,255,0.9)">
                {userData.email}
              </ThemedText>
            </View>
          </View>
        </View>

        {/* Modern Stats Cards */}
        <View style={styles.modernStatsContainer}>
          <View style={[styles.modernStatCard, { backgroundColor: colors.cardBackground }, Shadows.medium]}>
            <View style={styles.statIconContainer}>
              <ThemedText style={styles.statIcon}>💎</ThemedText>
            </View>
            <ThemedText style={[styles.modernStatLabel, { fontSize: Typography.sizes.xs, color: colors.textSecondary }]}>
              Membership
            </ThemedText>
            <ThemedText style={[styles.modernStatValue, { fontSize: Typography.sizes.base, fontWeight: Typography.weights.semibold, color: colors.text }]}>
              Free
            </ThemedText>
          </View>
          
          <View style={[styles.modernStatCard, { backgroundColor: colors.cardBackground }, Shadows.medium]}>
            <View style={[styles.statIconContainer, { backgroundColor: colors.primary }]}>
              <ThemedText style={styles.statIcon} lightColor="#fff" darkColor="#fff">💰</ThemedText>
            </View>
            <ThemedText style={[styles.modernStatLabel, { fontSize: Typography.sizes.xs, color: colors.textSecondary }]}>
              Balance
            </ThemedText>
            <ThemedText style={[styles.modernStatValue, { fontSize: Typography.sizes.base, fontWeight: Typography.weights.bold, color: colors.primary }]}>
              ${(userData?.balance || 0).toFixed(2)}
            </ThemedText>
          </View>
          
          <View style={[styles.modernStatCard, { backgroundColor: colors.cardBackground }, Shadows.medium]}>
            <View style={styles.statIconContainer}>
              <ThemedText style={styles.statIcon}>🚽</ThemedText>
            </View>
            <ThemedText style={[styles.modernStatLabel, { fontSize: Typography.sizes.xs, color: colors.textSecondary }]}>
              Visits
            </ThemedText>
            <ThemedText style={[styles.modernStatValue, { fontSize: Typography.sizes.base, fontWeight: Typography.weights.semibold, color: colors.text }]}>
              0
            </ThemedText>
          </View>
        </View>

        {/* Modern Add Funds Button */}
        <TouchableOpacity 
          style={[
            styles.modernAddFundsButton, 
            { 
              backgroundColor: (userData?.balance || 0) < 5 ? colors.error : colors.primary,
              opacity: addingFunds ? 0.7 : 1
            },
            Shadows.medium
          ]}
          onPress={handleAddFunds}
          disabled={addingFunds}
          activeOpacity={0.9}
        >
          <View style={styles.addFundsContent}>
            <View style={[styles.addFundsIcon, { backgroundColor: colors.background }]}>
              <ThemedText style={[styles.addFundsEmoji, { fontSize: Typography.sizes['2xl'] }]}>💰</ThemedText>
            </View>
            <ThemedText style={[styles.modernAddFundsText, { fontSize: Typography.sizes.base, fontWeight: Typography.weights.semibold }]} lightColor="#fff" darkColor="#fff">
              {addingFunds ? 'Adding Funds...' : 
               (userData?.balance || 0) < 5 ? 'Low Balance - Add Funds' : 
               'Add More Funds'}
            </ThemedText>
          </View>
        </TouchableOpacity>

        {/* Modern Profile Section */}
        <View style={[styles.modernProfileSection, { backgroundColor: colors.cardBackground }, Shadows.medium]}>
          <View style={styles.modernSectionHeader}>
            <View style={styles.sectionIconContainer}>
              <ThemedText style={styles.sectionIcon}>📋</ThemedText>
            </View>
            <ThemedText style={[styles.modernSectionTitle, { fontSize: Typography.sizes.xl, fontWeight: Typography.weights.semibold, color: colors.text }]}>
              Profile Information
            </ThemedText>
          </View>
          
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
            style={[styles.modernEditButton, { backgroundColor: colors.accent }, Shadows.small]}
            onPress={handleEditProfile}
            activeOpacity={0.9}
          >
            <View style={styles.editButtonContent}>
              <ThemedText style={styles.editButtonIcon}>✏️</ThemedText>
              <ThemedText style={[styles.modernEditButtonText, { fontSize: Typography.sizes.base, fontWeight: Typography.weights.medium }]} lightColor="#fff" darkColor="#fff">
                Edit Profile
              </ThemedText>
            </View>
          </TouchableOpacity>
        </View>

        {/* Action Buttons removed per requirements */}

        {/* Modern Sign Out Button */}
        <TouchableOpacity 
          style={[styles.modernSignOutButton, { backgroundColor: colors.cardBackground }, Shadows.small]}
          onPress={handleSignOut}
          activeOpacity={0.9}
        >
          <View style={styles.signOutContent}>
            <ThemedText style={styles.signOutIcon}>🚪</ThemedText>
            <ThemedText style={[styles.modernSignOutText, { color: colors.error, fontSize: Typography.sizes.base, fontWeight: Typography.weights.medium }]}>
              Sign Out
            </ThemedText>
          </View>
        </TouchableOpacity>

        {/* Modern Contact Support Button */}
        <TouchableOpacity 
          style={[styles.modernContactSupportButton, { backgroundColor: colors.cardBackground }, Shadows.small]}
          onPress={handleContactSupport}
          activeOpacity={0.9}
        >
          <View style={styles.contactSupportContent}>
            <ThemedText style={styles.contactSupportIcon}>💬</ThemedText>
            <ThemedText style={[styles.modernContactSupportText, { color: colors.textSecondary, fontSize: Typography.sizes.base, fontWeight: Typography.weights.medium }]}>
              Contact Support
            </ThemedText>
          </View>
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
  modernHeader: {
    paddingTop: Platform.OS === 'ios' ? 70 : 50,
    paddingHorizontal: 24,
    paddingBottom: 32,
    borderBottomWidth: 0,
    borderRadius: 0,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  modernHeaderContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  modernProfileAvatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 0,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modernProfileEmoji: {
    fontSize: Typography.sizes['3xl'],
    textAlign: 'center',
    lineHeight: Typography.sizes['4xl'],
    opacity: 0.9,
  },
  modernUserInfo: {
    flex: 1,
  },
  modernWelcomeText: {
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  modernEmailText: {
    opacity: 0.9,
    fontWeight: Typography.weights.medium,
  },
  modernStatsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginTop: -16, // Overlap with header
    gap: 12,
    zIndex: 1,
  },
  modernStatCard: {
    flex: 1,
    padding: 20,
    borderRadius: 20,
    borderWidth: 0,
    alignItems: 'center',
    minHeight: 120,
    justifyContent: 'center',
  },
  modernStatLabel: {
    textAlign: 'center',
    marginBottom: 4,
    opacity: 0.8,
  },
  modernStatValue: {
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  modernAddFundsButton: {
    marginHorizontal: 20,
    marginTop: 24,
    borderRadius: 20,
    borderWidth: 0,
    overflow: 'hidden',
  },
  modernAddFundsText: {
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  modernProfileSection: {
    marginHorizontal: 20,
    marginTop: 24,
    padding: 24,
    borderRadius: 24,
    borderWidth: 0,
  },
  modernSectionTitle: {
    letterSpacing: -0.3,
    marginLeft: 12,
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
  modernEditButton: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 16,
    borderWidth: 0,
    marginTop: 8,
  },
  modernEditButtonText: {
    letterSpacing: -0.2,
  },
  // New component styles for modern design
  statIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  statIcon: {
    fontSize: Typography.sizes['2xl'],
  },
  addFundsContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    paddingHorizontal: 24,
    gap: 16,
  },
  addFundsIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addFundsEmoji: {
    lineHeight: Typography.sizes['3xl'],
  },
  modernSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  sectionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionIcon: {
    fontSize: Typography.sizes.lg,
  },
  editButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  editButtonIcon: {
    fontSize: Typography.sizes.base,
  },
  signOutContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  signOutIcon: {
    fontSize: Typography.sizes.lg,
  },
  contactSupportContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  contactSupportIcon: {
    fontSize: Typography.sizes.lg,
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
  modernSignOutButton: {
    marginHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 0,
    marginBottom: 16,
  },
  modernSignOutText: {
    letterSpacing: -0.2,
  },
  modernContactSupportButton: {
    marginHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 0,
    marginBottom: 32,
  },
  modernContactSupportText: {
    letterSpacing: -0.2,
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

