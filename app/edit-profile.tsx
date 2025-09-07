import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { Colors } from '@/constants/Colors';
import { useAuth } from '@/contexts/AuthContext';
import { useColorScheme } from '@/hooks/useColorScheme';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

export default function EditProfileScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { user, userData, updateUserData, addFunds } = useAuth();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [bestBathroomTime, setBestBathroomTime] = useState('');
  const [saving, setSaving] = useState(false);
  const [addingFunds, setAddingFunds] = useState(false);

  useEffect(() => {
    if (userData) {
      setFirstName(userData.firstName || '');
      setLastName(userData.lastName || '');
      // If username is not present in schema yet, derive from name
      setUsername((userData as any).username || `${userData.firstName}${userData.lastName}`.toLowerCase());
      setBestBathroomTime(userData.bestBathroomTime || '');
    }
  }, [userData]);

  const isValid = useMemo(() => {
    return firstName.trim().length > 0 && lastName.trim().length > 0 && username.trim().length >= 3;
  }, [firstName, lastName, username]);

  const handleSave = async () => {
    if (!user) {
      Alert.alert('Not signed in', 'Please sign in again.');
      return;
    }
    if (!isValid) {
      Alert.alert('Invalid input', 'Please fill all required fields.');
      return;
    }

    try {
      setSaving(true);
      await updateUserData({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        bestBathroomTime: bestBathroomTime.trim(),
        // username field may not exist yet in type; added in context soon
        ...(username ? { username: username.trim() } as any : {}),
      } as any);
      Alert.alert('Saved', 'Your profile has been updated.', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (e) {
      Alert.alert('Error', 'Failed to update profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    router.back();
  };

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

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <ThemedText style={styles.title}>Edit Profile</ThemedText>

          {/* Balance Section */}
          <View style={[styles.balanceCard, { backgroundColor: colors.primary, borderColor: colors.borderColor }]}>
            <View style={styles.balanceHeader}>
              <ThemedText style={styles.balanceTitle} lightColor="#fff" darkColor="#fff">
                💰 Account Balance
              </ThemedText>
              <ThemedText style={styles.balanceAmount} lightColor="#fff" darkColor="#fff">
                ${(userData?.balance || 0).toFixed(2)}
              </ThemedText>
            </View>
            <TouchableOpacity
              onPress={handleAddFunds}
              style={[styles.addFundsButton, { backgroundColor: colors.warning }]}
              disabled={addingFunds}
            >
              <ThemedText style={styles.addFundsButtonText} lightColor="#000" darkColor="#000">
                {addingFunds ? '💳 Adding...' : '💳 Add Funds'}
              </ThemedText>
            </TouchableOpacity>
          </View>

          <View style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: colors.borderColor }]}> 
            <View style={styles.fieldRow}>
              <ThemedText style={styles.label}>Username</ThemedText>
              <TextInput
                value={username}
                onChangeText={setUsername}
                placeholder="yourcoolname"
                autoCapitalize="none"
                style={[styles.input, { backgroundColor: colors.inputBackground, color: colors.text, borderColor: colors.borderColor }]}
              />
            </View>

            <View style={styles.fieldRow}>
              <ThemedText style={styles.label}>First Name</ThemedText>
              <TextInput
                value={firstName}
                onChangeText={setFirstName}
                placeholder="First name"
                autoCapitalize="words"
                style={[styles.input, { backgroundColor: colors.inputBackground, color: colors.text, borderColor: colors.borderColor }]}
              />
            </View>

            <View style={styles.fieldRow}>
              <ThemedText style={styles.label}>Last Name</ThemedText>
              <TextInput
                value={lastName}
                onChangeText={setLastName}
                placeholder="Last name"
                autoCapitalize="words"
                style={[styles.input, { backgroundColor: colors.inputBackground, color: colors.text, borderColor: colors.borderColor }]}
              />
            </View>

            <View style={styles.fieldRow}>
              <ThemedText style={styles.label}>Best Bathroom Time</ThemedText>
              <TextInput
                value={bestBathroomTime}
                onChangeText={setBestBathroomTime}
                placeholder="e.g. 9:00 AM"
                autoCapitalize="none"
                style={[styles.input, { backgroundColor: colors.inputBackground, color: colors.text, borderColor: colors.borderColor }]}
              />
            </View>
          </View>

          <View style={styles.actions}>
            <TouchableOpacity
              onPress={handleCancel}
              style={[styles.button, { backgroundColor: colors.cardBackground, borderColor: colors.borderColor }]}
              disabled={saving}
            >
              <ThemedText style={styles.buttonText}>Cancel</ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleSave}
              style={[styles.button, { backgroundColor: isValid ? colors.primary : colors.borderColor, borderColor: '#000' }]}
              disabled={!isValid || saving}
            >
              <ThemedText style={[styles.buttonText, { color: '#fff' }]}>{saving ? 'Saving...' : 'Save Changes'}</ThemedText>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginVertical: 12,
  },
  balanceCard: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    marginBottom: 20,
  },
  balanceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  balanceTitle: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  balanceAmount: {
    fontSize: 24,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  addFundsButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
  },
  addFundsButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  card: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    marginBottom: 20,
  },
  fieldRow: {
    marginBottom: 14,
  },
  label: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 6,
  },
  input: {
    borderWidth: 2,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  button: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
  },
  buttonText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
});


