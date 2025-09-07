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
  const { user, userData, updateUserData } = useAuth();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [bestBathroomTime, setBestBathroomTime] = useState('');
  const [saving, setSaving] = useState(false);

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

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <ThemedText style={styles.title}>Edit Profile</ThemedText>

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


