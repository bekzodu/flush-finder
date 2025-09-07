import { ENV } from '@/config/env';
import { Colors } from '@/constants/Colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import * as Location from 'expo-location';
import * as geofire from 'geofire-common';
import React, { useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Switch,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete';
import { ThemedText } from './ThemedText';
import { ThemedView } from './ThemedView';

interface AddBathroomFormProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (bathroomData: BathroomFormData) => void;
}

export interface BathroomFormData {
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  geohash: string;
  hasRequirement: boolean;
  requirementType: 'code' | 'purchase' | 'customer' | '';
  requirementDetails: string;
  rating: number;
  hasToiletPaper: boolean;
  additionalNotes: string;
  cost: number;
}


export default function AddBathroomForm({ visible, onClose, onSubmit }: AddBathroomFormProps) {
  const colorScheme = useColorScheme();
  const colors = useMemo(() => Colors[colorScheme ?? 'light'], [colorScheme]);
  const googlePlacesRef = useRef<any>(null);

  const [formData, setFormData] = useState<BathroomFormData>({
    name: '',
    address: '',
    latitude: 0,
    longitude: 0,
    geohash: '',
    hasRequirement: false,
    requirementType: '',
    requirementDetails: '',
    rating: 5,
    hasToiletPaper: true,
    additionalNotes: '',
    cost: 0,
  });

  const [costInput, setCostInput] = useState<string>('0.00');
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);

  const handleGetCurrentLocation = async () => {
    try {
      setIsLoadingLocation(true);
      
      // Request permission if not already granted
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Location permission is needed to get your current location.');
        return;
      }

      // Get current position
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const { latitude, longitude } = location.coords;
      
      // Reverse geocode to get address
      const address = await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      });

      if (address.length > 0) {
        const addr = address[0];
        const fullAddress = `${addr.streetNumber || ''} ${addr.street || ''}, ${addr.city || ''}, ${addr.region || ''} ${addr.postalCode || ''}`.trim();
        
        const geohash = geofire.geohashForLocation([latitude, longitude]);
        setFormData(prev => ({
          ...prev,
          address: fullAddress,
          latitude,
          longitude,
          geohash,
        }));

        // Reflect the address in the autocomplete input and focus it
        googlePlacesRef.current?.setAddressText(fullAddress);
        googlePlacesRef.current?.focus();
      }
    } catch (error) {
      console.error('Error getting location:', error);
      Alert.alert('Error', 'Failed to get current location. Please enter address manually.');
    } finally {
      setIsLoadingLocation(false);
    }
  };

  const handleAddressSelect = (address: string, lat: number, lng: number) => {
    const geohash = geofire.geohashForLocation([lat, lng]);
    setFormData(prev => ({
      ...prev,
      address,
      latitude: lat,
      longitude: lng,
      geohash,
    }));
  };

  const handleSubmit = () => {
    // Convert cost input to number
    const costValue = parseFloat(costInput) || 0;
    
    // Validate required fields
    if (!formData.name.trim()) {
      Alert.alert('Missing Information', 'Please enter a bathroom name.');
      return;
    }
    if (!formData.address.trim()) {
      Alert.alert('Missing Information', 'Please enter an address or use current location.');
      return;
    }
    if (formData.hasRequirement && !formData.requirementType) {
      Alert.alert('Missing Information', 'Please specify the requirement type.');
      return;
    }
    if (costValue !== 0 && (costValue < 0.1 || costValue > 1)) {
      Alert.alert('Invalid Cost', 'Cost must be $0.00 (free) or between $0.10 and $1.00.');
      return;
    }

    // Submit with the numeric cost value
    onSubmit({ ...formData, cost: costValue });
    handleReset();
    onClose();
  };

  const handleReset = () => {
    setFormData({
      name: '',
      address: '',
      latitude: 0,
      longitude: 0,
      geohash: '',
      hasRequirement: false,
      requirementType: '',
      requirementDetails: '',
      rating: 5,
      hasToiletPaper: true,
      additionalNotes: '',
      cost: 0,
    });
    
    setCostInput('0.00');
    
    // Clear the Google Places Autocomplete field
    if (googlePlacesRef.current) {
      googlePlacesRef.current.clear();
    }
  };

  const renderStarRating = () => {
    return (
      <View style={styles.ratingContainer}>
        {[1, 2, 3, 4, 5].map((star) => (
          <TouchableOpacity
            key={star}
            onPress={() => setFormData(prev => ({ ...prev, rating: star }))}
            style={styles.starButton}
          >
            <ThemedText style={[
              styles.starText,
              { opacity: star <= formData.rating ? 1 : 0.3 }
            ]}>
              🚽
            </ThemedText>
          </TouchableOpacity>
        ))}
        <ThemedText style={styles.ratingText}>
          {formData.rating} toilet{formData.rating !== 1 ? 's' : ''}
        </ThemedText>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <ThemedView style={styles.container}>
        <View style={[styles.header, { backgroundColor: colors.background }]}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <ThemedText style={styles.closeButtonText}>✕</ThemedText>
          </TouchableOpacity>
          <ThemedText style={styles.headerTitle}>Add a 🚽</ThemedText>
          <View style={styles.headerSpacer} />
        </View>

        <KeyboardAvoidingView 
          style={styles.keyboardAvoidingView}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={100}
        >
          <FlatList
            data={[{ id: 'form' }]}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            renderItem={() => (
              <View style={styles.form}>
              
              {/* Bathroom Name */}
              <View style={styles.inputGroup}>
                <ThemedText style={styles.label}>Bathroom Name *</ThemedText>
                <TextInput
                  style={[styles.textInput, { backgroundColor: colors.inputBackground, color: colors.text }]}
                  value={formData.name}
                  onChangeText={(text: string) => setFormData(prev => ({ ...prev, name: text }))}
                  placeholder="e.g., Starbucks Downtown, McDonald's Restroom"
                  placeholderTextColor={colors.text + '80'}
                />
              </View>

              {/* Location */}
              <View style={styles.inputGroup}>
                <ThemedText style={styles.label}>Location *</ThemedText>
                <View style={styles.locationContainer}>
                  <View style={styles.autocompleteContainer}>
                    <GooglePlacesAutocomplete
                      ref={googlePlacesRef}
                      placeholder="Search for an address..."
                      query={{
                        key: ENV.GOOGLE_MAPS_API_KEY,
                        language: "en",
                        types: "establishment|geocode",
                      }}
                      fetchDetails={true}
                      minLength={2}
                      predefinedPlaces={[]}
                      onPress={(data, details = null) => {
                        if (details?.geometry?.location) {
                          handleAddressSelect(
                            data.description,
                            details.geometry.location.lat,
                            details.geometry.location.lng
                          );
                        }
                      }}
                      onFail={(error) => {
                        try {
                          console.log('Places error:', JSON.stringify(error));
                        } catch (_) {
                          console.log('Places error:', String(error));
                        }
                        Alert.alert('Search failed', 'Check API key & billing in Google Cloud.');
                      }}
                      styles={{
                        container: { flex: 0 },
                        textInput: {
                          height: 48,
                          borderColor: '#000',
                          borderWidth: 2,
                          borderRadius: 8,
                          paddingHorizontal: 12,
                          fontSize: 14,
                          backgroundColor: colors.inputBackground,
                          color: colors.text,
                        },
                        listView: {
                          position: 'absolute',
                          top: 50,
                          left: 0,
                          right: 0,
                          backgroundColor: colors.background,
                          borderWidth: 2,
                          borderColor: '#000',
                          borderRadius: 8,
                          zIndex: 10,
                          elevation: 10,
                        },
                        row: {
                          backgroundColor: colors.inputBackground,
                          paddingHorizontal: 12,
                          paddingVertical: 12,
                        },
                        separator: {
                          backgroundColor: '#e5e7eb',
                          height: 1,
                        },
                        description: {
                          color: colors.text,
                          fontSize: 14,
                        },
                        predefinedPlacesDescription: {
                          color: colors.text,
                        },
                      }}
                      textInputProps={{
                        placeholderTextColor: colors.text + '80',
                        onChangeText: (t: string) => {
                          if (formData.address !== t) {
                            setFormData(prev => ({ ...prev, address: t, latitude: 0, longitude: 0, geohash: '' }));
                          }
                        },
                      }}
                      enablePoweredByContainer={false}
                      keyboardShouldPersistTaps="handled"
                      debounce={300}
                    />
                  </View>
                  <TouchableOpacity 
                    style={[styles.locationButton, { backgroundColor: colors.primary }]}
                    onPress={handleGetCurrentLocation}
                    disabled={isLoadingLocation}
                  >
                    <ThemedText style={styles.locationButtonText} lightColor="#fff" darkColor="#fff">
                      {isLoadingLocation ? '📍...' : '📍 Current'}
                    </ThemedText>
                  </TouchableOpacity>
                </View>
                
                {/* Show selected address */}
                {formData.address ? (
                  <View style={styles.selectedAddressContainer}>
                    <ThemedText style={styles.selectedAddressLabel}>Selected:</ThemedText>
                    <ThemedText style={styles.selectedAddressText}>{formData.address}</ThemedText>
                  </View>
                ) : null}
              </View>

              {/* Requirements */}
              <View style={styles.inputGroup}>
                <ThemedText style={styles.label}>Access Requirements</ThemedText>
                <View style={styles.switchContainer}>
                  <ThemedText style={styles.switchLabel}>Has requirements?</ThemedText>
                  <Switch
                    value={formData.hasRequirement}
                    onValueChange={(value) => setFormData(prev => ({ 
                      ...prev, 
                      hasRequirement: value,
                      requirementType: value ? prev.requirementType : '',
                      requirementDetails: value ? prev.requirementDetails : ''
                    }))}
                    trackColor={{ false: '#ffffff', true: '#ffffff' }}
                    thumbColor={'#000000'}
                  />
                </View>
                
                {formData.hasRequirement && (
                  <View style={styles.requirementOptions}>
                    <ThemedText style={styles.subLabel}>Requirement Type:</ThemedText>
                    <View style={styles.requirementButtons}>
                      {[
                        { key: 'customer', label: 'Customers Only' },
                        { key: 'purchase', label: 'Must Purchase' },
                        { key: 'code', label: 'Access Code' }
                      ].map((option) => (
                        <TouchableOpacity
                          key={option.key}
                          style={[
                            styles.requirementButton,
                            { 
                              backgroundColor: formData.requirementType === option.key ? colors.primary : colors.inputBackground,
                              borderColor: colors.borderColor 
                            }
                          ]}
                          onPress={() => setFormData(prev => ({ ...prev, requirementType: option.key as any }))}
                        >
                          <ThemedText 
                            style={[
                              styles.requirementButtonText,
                              { color: formData.requirementType === option.key ? '#fff' : colors.text }
                            ]}
                          >
                            {option.label}
                          </ThemedText>
                        </TouchableOpacity>
                      ))}
                    </View>
                    
                    <TextInput
                      style={[styles.textInput, { backgroundColor: colors.inputBackground, color: colors.text }]}
                      value={formData.requirementDetails}
                      onChangeText={(text: string) => setFormData(prev => ({ ...prev, requirementDetails: text }))}
                      placeholder="Additional details (e.g., ask for code at counter)"
                      placeholderTextColor={colors.text + '80'}
                      multiline
                    />
                  </View>
                )}
              </View>

              {/* Initial Rating */}
              <View style={styles.inputGroup}>
                <ThemedText style={styles.label}>Initial Rating</ThemedText>
                {renderStarRating()}
              </View>

              {/* Cost */}
              <View style={styles.inputGroup}>
                <ThemedText style={styles.label}>Cost (USD) *</ThemedText>
                <ThemedText style={styles.subLabel}>Enter $0.00 (free) or $0.10 - $1.00</ThemedText>
                <View style={styles.costInputContainer}>
                  <ThemedText style={[styles.dollarSign, { color: colors.text }]}>$</ThemedText>
                  <TextInput
                    style={[styles.textInput, styles.costInput, { backgroundColor: colors.inputBackground, color: colors.text }]}
                    value={costInput}
                    onChangeText={(text: string) => {
                      // Remove any non-numeric characters except decimal point
                      const numericText = text.replace(/[^0-9.]/g, '');
                      // Ensure only one decimal point
                      const parts = numericText.split('.');
                      const cleanText = parts.length > 2 ? parts[0] + '.' + parts.slice(1).join('') : numericText;
                      
                      setCostInput(cleanText);
                    }}
                    placeholder="0.00"
                    placeholderTextColor={colors.text + '80'}
                    keyboardType="decimal-pad"
                    maxLength={4}
                  />
                </View>
              </View>

              {/* Toilet Paper */}
              <View style={styles.inputGroup}>
                <View style={styles.switchContainer}>
                  <ThemedText style={styles.switchLabel}>Has Toilet Paper? 🧻</ThemedText>
                  <Switch
                    value={formData.hasToiletPaper}
                    onValueChange={(value) => setFormData(prev => ({ ...prev, hasToiletPaper: value }))}
                    trackColor={{ false: '#ffffff', true: '#ffffff' }}
                    thumbColor={'#000000'}
                  />
                </View>
              </View>

              {/* Additional Notes */}
              <View style={styles.inputGroup}>
                <ThemedText style={styles.label}>Additional Notes</ThemedText>
                <TextInput
                  style={[styles.textInput, styles.textArea, { backgroundColor: colors.inputBackground, color: colors.text }]}
                  value={formData.additionalNotes}
                  onChangeText={(text: string) => setFormData(prev => ({ ...prev, additionalNotes: text }))}
                  placeholder="Any other details about this bathroom..."
                  placeholderTextColor={colors.text + '80'}
                  multiline
                  numberOfLines={3}
                />
              </View>

              {/* Submit Buttons */}
              <View style={styles.buttonContainer}>
                <TouchableOpacity 
                  style={[styles.submitButton, { backgroundColor: colors.primary }]}
                  onPress={handleSubmit}
                >
                  <ThemedText style={styles.submitButtonText} lightColor="#fff" darkColor="#fff">
                    🚽 Add Bathroom 🚽
                  </ThemedText>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={[styles.cancelButton, { backgroundColor: colors.inputBackground, borderColor: colors.borderColor }]}
                  onPress={onClose}
                >
                  <ThemedText style={styles.cancelButtonText}>
                    Cancel
                  </ThemedText>
                </TouchableOpacity>
              </View>
            </View>
            )}
          />
        </KeyboardAvoidingView>
      </ThemedView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
    borderBottomWidth: 2,
    borderBottomColor: '#000',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    flex: 1,
    textAlign: 'center',
  },
  closeButton: {
    padding: 8,
    width: 40,
  },
  closeButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  headerSpacer: {
    width: 40,
  },
  scrollContent: {
    flexGrow: 1,
  },
  form: {
    padding: 20,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  subLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 2,
    borderColor: '#000',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    minHeight: 44,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  locationInput: {
    flex: 1,
  },
  autocompleteContainer: {
    flex: 1,
    zIndex: 1,
  },
  locationButton: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#000',
    minHeight: 44,
    justifyContent: 'center',
  },
  locationButtonText: {
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  switchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  requirementOptions: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#00000020',
  },
  requirementButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  requirementButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 2,
  },
  requirementButtonText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  starButton: {
    padding: 4,
  },
  starText: {
    fontSize: 24,
  },
  ratingText: {
    marginLeft: 12,
    fontSize: 14,
    fontWeight: '600',
  },
  buttonContainer: {
    gap: 12,
    marginTop: 20,
    marginBottom: 40,
  },
  submitButton: {
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  cancelButton: {
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  selectedAddressContainer: {
    marginTop: 8,
    padding: 8,
    backgroundColor: '#f0f9ff',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  selectedAddressLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0369a1',
  },
  selectedAddressText: {
    fontSize: 12,
    color: '#0369a1',
    marginTop: 2,
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  costInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  dollarSign: {
    position: 'absolute',
    left: 12,
    fontSize: 16,
    fontWeight: 'bold',
    zIndex: 1,
  },
  costInput: {
    paddingLeft: 28,
    flex: 1,
  },
  errorText: {
    fontSize: 12,
    color: '#ef4444',
    marginTop: 4,
    fontWeight: '500',
  },
});
