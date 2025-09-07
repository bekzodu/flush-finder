import AddBathroomForm, { BathroomFormData } from '@/components/AddBathroomForm';
import { MapComponent, MarkerComponent } from '@/components/MapComponent';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { db } from '@/config/firebase';
import { Colors, Shadows, Typography } from '@/constants/Colors';
import { useAuth } from '@/contexts/AuthContext';
import { useColorScheme } from '@/hooks/useColorScheme';
import * as Location from 'expo-location';
import { StatusBar } from 'expo-status-bar';
import { addDoc, collection, doc, endAt, getDoc, getDocs, orderBy, query, serverTimestamp, startAt, updateDoc } from 'firebase/firestore';
import * as geofire from 'geofire-common';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Dimensions,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View
} from 'react-native';

type Bathroom = {
  id: string;
  name: string;
  distance: string;
  price: number;
  rating: number;
  type: 'free' | 'lowCost' | 'premium';
  latitude: number;
  longitude: number;
  address?: string;
  additionalNotes?: string;
  requirementDetails?: string;
  hasToiletPaper?: boolean;
};

type LocationState = {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
};

type BathroomDoc = {
  name: string;
  latitude: number;
  longitude: number;
  rating?: number; // Initial rating when bathroom is created
  ratings?: { [userId: string]: number }; // Map of user ratings
  cost?: number;
  type?: 'free' | 'lowCost' | 'premium';
  geohash: string;
  address?: string;
  additionalNotes?: string;
  requirementDetails?: string;
  hasToiletPaper?: boolean;
};

function calculateAverageRating(ratingsMap: any, fallbackRating?: number): number {
  if (!ratingsMap || typeof ratingsMap !== 'object') {
    return fallbackRating || 0;
  }

  // Clean up any email-based keys and only use UID-based ratings
  const validRatings: number[] = [];
  Object.entries(ratingsMap).forEach(([key, value]) => {
    if (!key.includes('@') && typeof value === 'number' && value >= 1 && value <= 5) {
      validRatings.push(value);
    }
  });

  if (validRatings.length === 0) {
    return fallbackRating || 0;
  }

  return validRatings.reduce((sum, rating) => sum + rating, 0) / validRatings.length;
}

async function fetchNearbyBathrooms(
  dbRef: any,
  centerLat: number,
  centerLng: number,
  radiusKm: number
): Promise<Bathroom[]> {
  const center: [number, number] = [centerLat, centerLng];
  const bounds = geofire.geohashQueryBounds(center, radiusKm * 1000);

  const queries = bounds.map(([start, end]) =>
    getDocs(
      query(
        collection(dbRef, 'bathrooms'),
        orderBy('geohash'),
        startAt(start),
        endAt(end)
      )
    )
  );

  const snapshots = await Promise.all(queries);

  const matches: Bathroom[] = [];
  const seen = new Set<string>();

  snapshots.forEach((snap) => {
    snap.forEach((doc) => {
      if (seen.has(doc.id)) return; // de-dup
      const data = doc.data() as BathroomDoc;
      const distKm = geofire.distanceBetween([data.latitude, data.longitude], center);
      if (distKm <= radiusKm) {
        seen.add(doc.id);
        // Calculate the actual average rating from ratings map, fallback to initial rating
        const averageRating = calculateAverageRating(data.ratings, data.rating);
        
        matches.push({
          id: doc.id,
          name: data.name,
          distance: `${distKm.toFixed(2)} km`,
          price: data.cost ?? 0,
          rating: averageRating,
          type: data.type ?? 'free',
          latitude: data.latitude,
          longitude: data.longitude,
          address: data.address,
          additionalNotes: data.additionalNotes,
          requirementDetails: data.requirementDetails,
          hasToiletPaper: data.hasToiletPaper,
        });
      }
    });
  });

  return matches;
}

const { width } = Dimensions.get('window');

export default function FlushFinderHomeScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { user, userData, chargeFunds } = useAuth();

  // Location and permission states
  const [location, setLocation] = useState<LocationState | null>(null);
  const [locationPermission, setLocationPermission] = useState<boolean>(false);
  const [isLoadingLocation, setIsLoadingLocation] = useState<boolean>(true);
  
  // Add Bathroom modal state
  const [isAddBathroomModalVisible, setIsAddBathroomModalVisible] = useState<boolean>(false);
  
  // Selected bathroom for expanded view
  const [selectedBathroom, setSelectedBathroom] = useState<Bathroom | null>(null);
  
  // Rating modal state
  const [isRatingModalVisible, setIsRatingModalVisible] = useState<boolean>(false);
  const [selectedRating, setSelectedRating] = useState<number>(0);
  const [isSubmittingRating, setIsSubmittingRating] = useState<boolean>(false);
  const [bathroomToRate, setBathroomToRate] = useState<Bathroom | null>(null);
  const [userPreviousRating, setUserPreviousRating] = useState<number | null>(null);

  // Replace mock data with real geo-query state
  const [bathrooms, setBathrooms] = useState<Bathroom[]>([]);
  
  // Pull-to-refresh state
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Optional: ref to map for fit/animate
  const mapRef = React.useRef<any>(null);

  // Request location permission and get current location
  useEffect(() => {
    requestLocationPermission();
  }, []);

  // Once you have user location, load nearby bathrooms
  useEffect(() => {
    if (!location) return;
    loadNearbyBathrooms();
  }, [location?.latitude, location?.longitude]);

  const addMockBathroomsIfNeeded = async () => {
    if (!location || !user) {
      console.log('🚽 MOCK DEBUG: Missing location or user:', { hasLocation: !!location, hasUser: !!user });
      return;
    }
    
    try {
      // Check if we already have bathrooms in this area
      const existing = await fetchNearbyBathrooms(db, location.latitude, location.longitude, 8);
      console.log('🚽 MOCK DEBUG: Existing bathrooms found:', existing.length);
      
      // Let's always add mock data for now (remove this condition to force-add)
      // if (existing.length > 0) return; // Already have data, don't add mocks
      
      const mockBathrooms = [
        // FREE BATHROOMS
        {
          name: "Central Park Public Restroom",
          latitude: location.latitude + 0.001,
          longitude: location.longitude + 0.001,
          cost: 0,
          type: 'free',
          rating: 3,
          hasToiletPaper: true,
          address: "Central Park, 5th Ave, New York, NY",
          additionalNotes: "Clean public restroom, can get busy on weekends",
          geohash: geofire.geohashForLocation([location.latitude + 0.001, location.longitude + 0.001])
        },
        {
          name: "McDonald's Restroom",
          latitude: location.latitude - 0.002,
          longitude: location.longitude + 0.003,
          cost: 0,
          type: 'free',
          rating: 3.5,
          hasToiletPaper: true,
          address: "McDonald's, 123 Main St, New York, NY",
          additionalNotes: "Customer use only, but usually accessible",
          requirementDetails: "Purchase required (rarely enforced)",
          geohash: geofire.geohashForLocation([location.latitude - 0.002, location.longitude + 0.003])
        },
        {
          name: "Library Public Facilities",
          latitude: location.latitude + 0.003,
          longitude: location.longitude - 0.001,
          cost: 0,
          type: 'free',
          rating: 4,
          hasToiletPaper: true,
          address: "New York Public Library, 5th Ave, New York, NY",
          additionalNotes: "Very clean, quiet, and well-maintained",
          geohash: geofire.geohashForLocation([location.latitude + 0.003, location.longitude - 0.001])
        },
        
        // LOW-COST BATHROOMS
        {
          name: "Starbucks Premium Potty",
          latitude: location.latitude + 0.002,
          longitude: location.longitude + 0.002,
          cost: 0.50,
          type: 'lowCost',
          rating: 4.5,
          hasToiletPaper: true,
          address: "Starbucks, 456 Coffee Ave, New York, NY",
          additionalNotes: "Always clean, smells like coffee, free WiFi nearby",
          requirementDetails: "Small fee for maintenance",
          geohash: geofire.geohashForLocation([location.latitude + 0.002, location.longitude + 0.002])
        },
        {
          name: "Quick Stop Gas Station",
          latitude: location.latitude - 0.001,
          longitude: location.longitude - 0.002,
          cost: 0.25,
          type: 'lowCost',
          rating: 2.5,
          hasToiletPaper: false,
          address: "Shell Gas Station, 789 Highway Rd, New York, NY",
          additionalNotes: "Coin-operated, bring quarters! BYOTP recommended",
          requirementDetails: "Exact change required",
          geohash: geofire.geohashForLocation([location.latitude - 0.001, location.longitude - 0.002])
        },
        {
          name: "Mall Food Court Facilities",
          latitude: location.latitude + 0.004,
          longitude: location.longitude + 0.004,
          cost: 0.75,
          type: 'lowCost',
          rating: 3.8,
          hasToiletPaper: true,
          address: "Shopping Center, 321 Mall Dr, New York, NY",
          additionalNotes: "Clean mall restrooms, family-friendly",
          geohash: geofire.geohashForLocation([location.latitude + 0.004, location.longitude + 0.004])
        },

        // PREMIUM BATHROOMS
        {
          name: "The Ritz-Carlton Royal Throne",
          latitude: location.latitude - 0.003,
          longitude: location.longitude + 0.005,
          cost: 2.50,
          type: 'premium',
          rating: 5,
          hasToiletPaper: true,
          address: "The Ritz-Carlton, 100 Luxury Ave, New York, NY",
          additionalNotes: "Marble floors, heated seats, complimentary mints! 👑",
          requirementDetails: "Luxury restroom experience",
          geohash: geofire.geohashForLocation([location.latitude - 0.003, location.longitude + 0.005])
        },
        {
          name: "Spa Zen Bathroom Oasis",
          latitude: location.latitude + 0.005,
          longitude: location.longitude - 0.003,
          cost: 1.99,
          type: 'premium',
          rating: 4.8,
          hasToiletPaper: true,
          address: "Zen Day Spa, 555 Relaxation St, New York, NY",
          additionalNotes: "Aromatherapy, soft music, bidets available 🧘‍♀️",
          requirementDetails: "Premium spa facilities",
          geohash: geofire.geohashForLocation([location.latitude + 0.005, location.longitude - 0.003])
        },
        {
          name: "Airport VIP Lounge Lavatory",
          latitude: location.latitude - 0.004,
          longitude: location.longitude - 0.004,
          cost: 3.00,
          type: 'premium',
          rating: 4.9,
          hasToiletPaper: true,
          address: "JFK Airport, Terminal 4, New York, NY",
          additionalNotes: "First-class experience, champagne optional 🥂",
          requirementDetails: "VIP lounge access fee",
          geohash: geofire.geohashForLocation([location.latitude - 0.004, location.longitude - 0.004])
        },
        {
          name: "Hipster Coffee Co. Artisanal Loo",
          latitude: location.latitude + 0.0015,
          longitude: location.longitude - 0.0025,
          cost: 1.25,
          type: 'premium',
          rating: 4.2,
          hasToiletPaper: true,
          address: "Brooklyn Brew, 789 Williamsburg Ave, Brooklyn, NY",
          additionalNotes: "Mason jar soap dispensers, Edison bulb lighting ✨",
          requirementDetails: "Artisanal bathroom experience",
          geohash: geofire.geohashForLocation([location.latitude + 0.0015, location.longitude - 0.0025])
        }
      ];

      // Add all mock bathrooms to Firestore
      const bathroomsRef = collection(db, 'bathrooms');
      console.log('🚽 MOCK DEBUG: Starting to add', mockBathrooms.length, 'bathrooms');
      
      for (let i = 0; i < mockBathrooms.length; i++) {
        const bathroom = mockBathrooms[i];
        try {
          const docData = {
            ...bathroom,
            ratings: { [user.uid]: bathroom.rating }, // Initialize with creator's rating
            createdBy: 'mock-data',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          const docRef = await addDoc(bathroomsRef, docData);
          console.log('🚽 MOCK DEBUG: Added bathroom', i + 1, bathroom.name, 'with ID:', docRef.id);
        } catch (err) {
          console.error('🚽 MOCK ERROR: Failed to add bathroom', bathroom.name, err);
        }
      }
      
      console.log('🚽 MOCK DATA: Finished adding bathrooms');
    } catch (error) {
      console.error('🚽 MOCK ERROR: General error adding mock bathrooms:', error);
    }
  };

  const loadNearbyBathrooms = async () => {
    if (!location) return;
    
    console.log('🚽 LOAD DEBUG: Loading bathrooms for location:', location.latitude, location.longitude);
    
    // Add mock bathrooms first if this is the first load
    await addMockBathroomsIfNeeded();
    
    const results = await fetchNearbyBathrooms(
      db,
      location.latitude,
      location.longitude,
      8
    );
    
    console.log('🚽 LOAD DEBUG: Found', results.length, 'bathrooms after fetch');
    results.forEach((bathroom, i) => {
      console.log(`🚽 LOAD DEBUG: Bathroom ${i + 1}:`, bathroom.name, `$${bathroom.price}`, bathroom.type);
    });
    
    setBathrooms(results);

    // Fit to pins (if any)
    if (results.length && mapRef.current) {
      mapRef.current.fitToCoordinates(
        results.map((b) => ({ latitude: b.latitude, longitude: b.longitude })),
        { edgePadding: { top: 60, right: 60, bottom: 60, left: 60 }, animated: true }
      );
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    
    try {
      // Get fresh location if permission is granted
      if (locationPermission) {
        try {
          const currentLocation = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.High,
          });
          
          const { latitude, longitude } = currentLocation.coords;
          
          // Update location state with fresh coordinates
          setLocation({
            latitude,
            longitude,
            latitudeDelta: 0.01,
            longitudeDelta: 0.01,
          });
          
          // Load bathrooms with fresh location
          const results = await fetchNearbyBathrooms(
            db,
            latitude,
            longitude,
            8
          );
          setBathrooms(results);
          
          // Fit to pins (if any)
          if (results.length && mapRef.current) {
            mapRef.current.fitToCoordinates(
              results.map((b) => ({ latitude: b.latitude, longitude: b.longitude })),
              { edgePadding: { top: 60, right: 60, bottom: 60, left: 60 }, animated: true }
            );
          }
        } catch (locationError) {
          console.error('Error getting fresh location:', locationError);
          // Fallback to existing location if available
          if (location) {
            await loadNearbyBathrooms();
          }
        }
      } else if (location) {
        // If no location permission but we have cached location, just refresh data
        await loadNearbyBathrooms();
      }
    } catch (error) {
      console.error('Error refreshing bathrooms:', error);
      Alert.alert(
        '🔄 Refresh Error',
        'Unable to refresh bathroom data. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsRefreshing(false);
    }
  };

  const requestLocationPermission = async () => {
    try {
      setIsLoadingLocation(true);
      
      // Request permission
      let { status } = await Location.requestForegroundPermissionsAsync();
      
      if (status !== 'granted') {
        Alert.alert(
          '😱 GPS is MIA!',
          'We\'re flying blind here! Enable location so we can guide you to sweet, sweet relief! 🗺️',
          [
            { text: 'I\'ll Tough It Out 😬', style: 'cancel' },
            { text: 'SOS! FIND ME! 🆘', onPress: requestLocationPermission }
          ]
        );
        setLocationPermission(false);
        setIsLoadingLocation(false);
        return;
      }

      setLocationPermission(true);

      // Get current position
      let currentLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const { latitude, longitude } = currentLocation.coords;
      
      setLocation({
        latitude,
        longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      });

    } catch (error) {
      console.error('Error getting location:', error);
      Alert.alert(
        '📍 Location Services Went to the Bathroom',
        'GPS took a coffee break! Try again in a moment? ☕😅',
        [{ text: 'Roger That! 🚀', onPress: () => setIsLoadingLocation(false) }]
      );
    } finally {
      setIsLoadingLocation(false);
    }
  };

  const handleFindNearestBathroom = () => {
    if (!locationPermission) {
      Alert.alert(
        '🚫 Mission Impossible Without GPS!',
        'We\'re bathroom detectives, not mind readers! Enable location to solve this mystery! 🕵️‍♂️',
        [{ text: 'Deploy GPS! 🛡️', onPress: requestLocationPermission }]
      );
      return;
    }
    Alert.alert('🔍 Mission: Possible Relief!', 'Activating bathroom radar... beep beep beep! 📶🚀');
  };


  const handleRateLastVisit = () => {
    Alert.alert('📝 Bathroom Critic Mode Activated!', 'Time to spill the tea (not literally)! How was your pit stop? ☕📝');
  };

  const handleAddBathroom = () => {
    setIsAddBathroomModalVisible(true);
  };

  const handleBathroomFormSubmit = async (bathroomData: BathroomFormData) => {
    try {
      if (!user) {
        Alert.alert('Sign in required', 'Please sign in to add a bathroom.');
        return;
      }

      // Try to capture poster's current location at submit time
      let postedFrom: { latitude: number; longitude: number } | null = null;
      try {
        let granted = locationPermission;
        if (!granted) {
          const { status } = await Location.requestForegroundPermissionsAsync();
          granted = status === 'granted';
        }
        if (granted) {
          const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
          postedFrom = {
            latitude: current.coords.latitude,
            longitude: current.coords.longitude,
          };
        }
      } catch (locErr) {
        // Non-fatal: proceed without poster location if unavailable
        console.warn('Could not get poster location at submit time:', locErr);
      }

      const bathroomsRef = collection(db, 'bathrooms');
      const newDoc = {
        name: bathroomData.name,
        address: bathroomData.address,
        latitude: bathroomData.latitude,
        longitude: bathroomData.longitude,
        geohash: bathroomData.geohash, // 👈 add geohash
        hasRequirement: bathroomData.hasRequirement,
        requirementType: bathroomData.requirementType || null,
        requirementDetails: bathroomData.requirementDetails || null,
        rating: bathroomData.rating, // Keep for backward compatibility
        ratings: { [user.uid]: bathroomData.rating }, // Initialize ratings map with creator's rating
        hasToiletPaper: bathroomData.hasToiletPaper,
        additionalNotes: bathroomData.additionalNotes || null,
        cost: bathroomData.cost,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        postedFrom,
      };

      await addDoc(bathroomsRef, newDoc);

      Alert.alert(
        '🎉 Bathroom Added Successfully!',
        `Thanks for contributing! "${bathroomData.name}" has been added and will help fellow bathroom seekers! 🚽✨`,
        [{ text: 'Awesome! 🌟' }]
      );
    } catch (error) {
      console.error('Error saving bathroom:', error);
      Alert.alert('Error', 'Failed to add bathroom. Please try again.');
    }
  };

  const handleRatingSubmit = async () => {
    if (!bathroomToRate || !user || selectedRating === 0) {
      Alert.alert('Error', 'Please select a rating before submitting.');
      return;
    }

    setIsSubmittingRating(true);
    
    try {
      const bathroomRef = doc(db, 'bathrooms', bathroomToRate.id);
      
      // Get current bathroom data to calculate new average
      const bathroomDoc = await getDoc(bathroomRef);
      const currentData = bathroomDoc.data();
      
      // Check if user has already rated this bathroom
      const currentRatings = currentData?.ratings || {};
      
      // Clean up any email-based keys and convert to UID-based
      const cleanedRatings: { [key: string]: number } = {};
      Object.entries(currentRatings).forEach(([key, value]) => {
        // If the key looks like an email, skip it (we'll use UID instead)
        if (key.includes('@')) {
          return;
        }
        cleanedRatings[key] = value as number;
      });
      
      const userPreviousRating = cleanedRatings[user.uid];
      const isUpdatingRating = userPreviousRating !== undefined;
      
      // Update ratings map with userId: rating (using cleaned ratings)
      const updatedRatings = {
        ...cleanedRatings,
        [user.uid]: selectedRating
      };

      await updateDoc(bathroomRef, {
        ratings: updatedRatings,
        updatedAt: serverTimestamp(),
      });

      // Calculate new average rating using the helper function
      const averageRating = calculateAverageRating(updatedRatings);

      // Update the bathroom in local state
      setBathrooms(prev => prev.map(bathroom => 
        bathroom.id === bathroomToRate.id 
          ? { ...bathroom, rating: averageRating }
          : bathroom
      ));

      const messageTitle = isUpdatingRating ? '⭐ Rating Updated!' : '⭐ Rating Submitted!';
      const messageText = isUpdatingRating 
        ? `Updated your rating for "${bathroomToRate.name}" from ${userPreviousRating} to ${selectedRating} stars! 🚽✨`
        : `Thanks for rating "${bathroomToRate.name}"! Your ${selectedRating}-star rating helps other bathroom seekers! 🚽✨`;
      
      Alert.alert(messageTitle, messageText, [{ text: 'Awesome! 🌟' }]);

      // Reset rating modal
      setIsRatingModalVisible(false);
      setSelectedRating(0);
      setBathroomToRate(null);
      setUserPreviousRating(null);
      
    } catch (error) {
      console.error('Error submitting rating:', error);
      Alert.alert('Error', 'Failed to submit rating. Please try again.');
    } finally {
      setIsSubmittingRating(false);
    }
  };

  const getUserPreviousRating = async (bathroomId: string): Promise<number | null> => {
    if (!user) return null;
    
    try {
      const bathroomRef = doc(db, 'bathrooms', bathroomId);
      const bathroomDoc = await getDoc(bathroomRef);
      const data = bathroomDoc.data();
      const ratings = data?.ratings || {};
      
      // Clean up any email-based keys and only look for UID-based ratings
      const cleanedRatings: { [key: string]: number } = {};
      Object.entries(ratings).forEach(([key, value]) => {
        if (!key.includes('@')) {
          cleanedRatings[key] = value as number;
        }
      });
      
      return cleanedRatings[user.uid] || null;
    } catch (error) {
      console.error('Error getting user previous rating:', error);
      return null;
    }
  };

  const getBathroomTypeFromPrice = (price: number): 'free' | 'lowCost' | 'premium' => {
    if (price === 0) return 'free';
    if (price >= 0.01 && price <= 0.65) return 'lowCost';
    return 'premium'; // $0.66 and above
  };

  const getBathroomTypeColor = (price: number) => {
    const type = getBathroomTypeFromPrice(price);
    switch (type) {
      case 'free': return colors.free;
      case 'lowCost': return colors.warning;
      case 'premium': return colors.premium;
      default: return colors.primary;
    }
  };

  const getMarkerColor = (price: number) => {
    const type = getBathroomTypeFromPrice(price);
    switch (type) {
      case 'free': return '#10b981';
      case 'lowCost': return '#f59e0b';
      case 'premium': return '#ec4899';
      default: return '#2563eb';
    }
  };

  const handleGetDirections = async (bathroom: Bathroom) => {
    if (!user || !userData) {
      Alert.alert('Sign in required', 'Please sign in to use directions and bathroom services.');
      return;
    }

    const cost = bathroom.price || 0;
    
    // Check if user has sufficient funds for paid bathrooms
    if (cost > 0) {
      if (userData.balance < cost) {
        Alert.alert(
          '💰 Insufficient Funds',
          `This bathroom costs $${cost.toFixed(2)}, but you only have $${userData.balance.toFixed(2)} in your account. Would you like to add funds?`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Add Funds', onPress: () => {
              Alert.alert('Add Funds', 'Please go to your profile to add funds to your account!');
            }}
          ]
        );
        return;
      }

      // Show confirmation for paid toilets
      Alert.alert(
        '💳 Confirm Usage',
        `Using "${bathroom.name}" will cost $${cost.toFixed(2)}. Your balance: $${userData.balance.toFixed(2)}. Continue?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Yes, Use Bathroom', onPress: () => proceedWithDirections(bathroom, cost) }
        ]
      );
    } else {
      // Free bathroom - proceed directly
      proceedWithDirections(bathroom, cost);
    }
  };

  const handleUseBathroom = async (bathroom: Bathroom) => {
    if (!user || !userData) {
      Alert.alert('Sign in required', 'Please sign in to use bathroom services.');
      return;
    }

    const cost = bathroom.price || 0;
    
    // Check if user has sufficient funds
    if (userData.balance < cost) {
      Alert.alert(
        '💰 Insufficient Funds',
        `This bathroom costs $${cost.toFixed(2)}, but you only have $${userData.balance.toFixed(2)} in your account. Would you like to add funds?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Go to Profile', onPress: () => {
            setSelectedBathroom(null); // Close current modal
            // Navigate to profile tab - you might need to adjust this based on your navigation setup
            Alert.alert('Add Funds', 'Go to your Profile tab to add funds to your account!');
          }}
        ]
      );
      return;
    }

    // Show payment confirmation
    Alert.alert(
      '💳 Confirm Payment',
      `You're about to use "${bathroom.name}" for $${cost.toFixed(2)}.\n\nYour current balance: $${userData.balance.toFixed(2)}\nAfter payment: $${(userData.balance - cost).toFixed(2)}\n\nProceed with payment?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Pay & Use Bathroom', 
          onPress: () => processBathroomPayment(bathroom, cost),
          style: 'default'
        }
      ]
    );
  };

  const processBathroomPayment = async (bathroom: Bathroom, cost: number) => {
    try {
      // Charge the user
      const charged = await chargeFunds(cost);
      if (!charged) {
        Alert.alert('Payment Error', 'Unable to process payment. Please try again.');
        return;
      }
      
      console.log(`💰 CHARGED: $${cost.toFixed(2)} for ${bathroom.name}`);
      
      // Close the bathroom details modal
      setSelectedBathroom(null);
      
      // Show success message with directions option
      Alert.alert(
        '🎉 Payment Successful!',
        `You've successfully paid $${cost.toFixed(2)} for "${bathroom.name}"!\n\nRemaining balance: $${((userData?.balance || 0) - cost).toFixed(2)}\n\nWould you like directions now?`,
        [
          { text: 'Not Now', style: 'cancel' },
          { 
            text: 'Get Directions', 
            onPress: () => proceedWithDirections(bathroom, 0) // Cost is 0 since already paid
          }
        ]
      );
      
    } catch (error) {
      console.error('Error processing bathroom payment:', error);
      Alert.alert(
        '💸 Payment Error',
        'Something went wrong while processing your payment. Please try again.',
        [{ text: 'OK' }]
      );
    }
  };

  const proceedWithDirections = async (bathroom: Bathroom, cost: number) => {
    try {
      // Only charge if cost > 0 (this is for legacy free bathroom usage)
      if (cost > 0) {
        const charged = await chargeFunds(cost);
        if (!charged) {
          Alert.alert('Payment Error', 'Unable to process payment. Please try again.');
          return;
        }
        
        console.log(`💰 CHARGED: $${cost.toFixed(2)} for ${bathroom.name}`);
        Alert.alert(
          '💸 Payment Successful!',
          `Charged $${cost.toFixed(2)} for "${bathroom.name}". Remaining balance: $${((userData?.balance || 0) - cost).toFixed(2)}`,
          [{ text: 'OK' }]
        );
      }

      // Open directions
      let url: string;
      
      if (Platform.OS === 'ios') {
        // For iOS, use Apple Maps
        if (bathroom.address) {
          // Use address if available
          const encodedAddress = encodeURIComponent(bathroom.address);
          url = `http://maps.apple.com/?q=${encodedAddress}`;
        } else {
          // Fallback to coordinates
          url = `http://maps.apple.com/?ll=${bathroom.latitude},${bathroom.longitude}&q=${encodeURIComponent(bathroom.name)}`;
        }
      } else {
        // For Android, use Google Maps
        if (bathroom.address) {
          const encodedAddress = encodeURIComponent(bathroom.address);
          url = `https://www.google.com/maps/search/?api=1&query=${encodedAddress}`;
        } else {
          url = `https://www.google.com/maps/search/?api=1&query=${bathroom.latitude},${bathroom.longitude}`;
        }
      }

      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
      } else {
        Alert.alert(
          '🗺️ Navigation Error',
          'Unable to open maps app. Please check if you have a maps app installed.',
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      console.error('Error in proceedWithDirections:', error);
      Alert.alert(
        '🗺️ Navigation Error',
        'Something went wrong while trying to open directions. Please try again.',
        [{ text: 'OK' }]
      );
    }
  };

  // Default to NYC if no location permission
  const defaultLocation = {
    latitude: 40.7589,
    longitude: -73.9851,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  };

  return (
    <ThemedView style={styles.container}>
      <StatusBar style="light" translucent={true} backgroundColor="transparent" />
      
      {/* Map Section - Full width from top */}
      <View style={styles.mapSection}>
        {isLoadingLocation ? (
          <View style={[styles.mapPlaceholder, { backgroundColor: colors.inputBackground }]}>
            <ThemedText style={styles.placeholderText}>
              🚽 Scanning for emergency relief stations...
            </ThemedText>
          </View>
        ) : (
          <MapComponent
            ref={mapRef}
            style={styles.map}
            region={location || defaultLocation}
            showsUserLocation={locationPermission}
            showsMyLocationButton={locationPermission}
            showsCompass={true}
            showsScale={true}
            mapType="standard"
            minZoomLevel={10}
            maxZoomLevel={18}
            showsPointsOfInterest={false}
            showsBuildings={false}
            showsIndoors={false}
            showsTraffic={false}
            customMapStyle={[
              {
                "featureType": "poi",
                "stylers": [{ "visibility": "off" }]
              },
              {
                "featureType": "poi.business",
                "stylers": [{ "visibility": "off" }]
              },
              {
                "featureType": "poi.attraction",
                "stylers": [{ "visibility": "off" }]
              },
              {
                "featureType": "poi.government",
                "stylers": [{ "visibility": "off" }]
              },
              {
                "featureType": "poi.medical",
                "stylers": [{ "visibility": "off" }]
              },
              {
                "featureType": "poi.park",
                "stylers": [{ "visibility": "off" }]
              },
              {
                "featureType": "poi.place_of_worship",
                "stylers": [{ "visibility": "off" }]
              },
              {
                "featureType": "poi.school",
                "stylers": [{ "visibility": "off" }]
              },
              {
                "featureType": "poi.sports_complex",
                "stylers": [{ "visibility": "off" }]
              },
              {
                "featureType": "transit",
                "stylers": [{ "visibility": "off" }]
              },
              {
                "featureType": "transit.line",
                "stylers": [{ "visibility": "off" }]
              },
              {
                "featureType": "transit.station",
                "stylers": [{ "visibility": "off" }]
              },
              {
                "featureType": "transit.station.airport",
                "stylers": [{ "visibility": "off" }]
              },
              {
                "featureType": "transit.station.bus",
                "stylers": [{ "visibility": "off" }]
              },
              {
                "featureType": "transit.station.rail",
                "stylers": [{ "visibility": "off" }]
              }
            ]}
          >
            {bathrooms.map((bathroom) => (
              <MarkerComponent
                key={bathroom.id}
                coordinate={{
                  latitude: bathroom.latitude,
                  longitude: bathroom.longitude,
                }}
                title={bathroom.name}
                description={`$${(bathroom.price ?? 0).toFixed(2)} • ⭐ ${bathroom.rating ?? 0}`}
                pinColor={getMarkerColor(bathroom.price ?? 0)}
                onPress={() => setSelectedBathroom(bathroom)}
              />
            ))}
          </MapComponent>
        )}
        
        {/* Modern Header Overlay */}
        <View style={styles.titleOverlay}>
          <View style={[styles.modernHeader, { backgroundColor: colors.cardBackground }, Shadows.medium]}>
            <View style={styles.headerLeft}>
              <ThemedText style={[styles.appTitle, { color: colors.text, fontSize: Typography.sizes.xl, fontWeight: Typography.weights.bold }]}>
                RestStop
              </ThemedText>
              <ThemedText style={[styles.appSubtitle, { color: colors.textSecondary, fontSize: Typography.sizes.sm }]}>
                Find your perfect pit stop
              </ThemedText>
            </View>
            <View style={styles.headerRight}>
              {/* Balance Display */}
              {userData && (
                <View style={[styles.modernBalanceDisplay, { backgroundColor: colors.primary }, Shadows.small]}>
                  <ThemedText style={[styles.balanceAmount, { color: '#fff', fontSize: Typography.sizes.lg, fontWeight: Typography.weights.bold }]}>
                    ${userData.balance.toFixed(2)}
                  </ThemedText>
                </View>
              )}
              {!locationPermission && (
                <TouchableOpacity 
                  style={[styles.modernLocationButton, { backgroundColor: colors.warning }, Shadows.small]}
                  onPress={requestLocationPermission}
                >
                  <ThemedText style={[styles.locationButtonText, { color: colors.text, fontSize: Typography.sizes.xs, fontWeight: Typography.weights.semibold }]}>
                    Enable Location
                  </ThemedText>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
        
        {/* Legend overlay at bottom of map */}
        <View style={styles.legendOverlay}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#10b981' }]} />
            <ThemedText style={styles.legendText}>$0 🎉</ThemedText>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#f59e0b' }]} />
            <ThemedText style={styles.legendText}>$0.01-$0.65 💵</ThemedText>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#ec4899' }]} />
            <ThemedText style={styles.legendText}>$0.66+ 💎</ThemedText>
          </View>
        </View>

        {/* Recenter and Refresh buttons */}
        {location && locationPermission && (
          <View style={styles.mapButtonsContainer}>
            <TouchableOpacity 
              style={[styles.mapButton, { backgroundColor: colors.accent }]}
              onPress={handleRefresh}
              disabled={isRefreshing}
            >
              <ThemedText style={styles.mapButtonText} lightColor="#fff" darkColor="#fff">
                {isRefreshing ? '⏳' : '🔄'}
              </ThemedText>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.mapButton, { backgroundColor: colors.primary }]}
              onPress={() => {
                if (mapRef.current && location) {
                  mapRef.current.animateToRegion({
                    latitude: location.latitude,
                    longitude: location.longitude,
                    latitudeDelta: 0.01,
                    longitudeDelta: 0.01,
                  }, 500);
                }
              }}
            >
              <ThemedText style={styles.mapButtonText} lightColor="#fff" darkColor="#fff">
                📍
              </ThemedText>
            </TouchableOpacity>
          </View>
        )}

      </View>
      
      <ScrollView 
        style={styles.scrollView} 
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
            title="🚽 Updating bathroom intel..."
            titleColor={colors.text}
          />
        }
      >

        {/* Modern Action Buttons */}
        <View style={styles.modernActionsGrid}>
          <TouchableOpacity 
            style={[styles.modernActionButton, { backgroundColor: colors.secondary }, Shadows.medium]}
            onPress={handleAddBathroom}
            activeOpacity={0.9}
          >
            <View style={styles.actionButtonContent}>
              <View style={[styles.actionIcon, { backgroundColor: colors.background }]}>
                <ThemedText style={[styles.actionEmoji, { fontSize: Typography.sizes['2xl'] }]}>🚽</ThemedText>
              </View>
              <ThemedText style={[styles.modernActionText, { color: colors.background, fontSize: Typography.sizes.base, fontWeight: Typography.weights.semibold }]}>
                Add Bathroom
              </ThemedText>
            </View>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.modernActionButton, { backgroundColor: colors.accent }, Shadows.medium]}
            onPress={handleRateLastVisit}
            activeOpacity={0.9}
          >
            <View style={styles.actionButtonContent}>
              <View style={[styles.actionIcon, { backgroundColor: colors.background }]}>
                <ThemedText style={[styles.actionEmoji, { fontSize: Typography.sizes['2xl'] }]}>⭐</ThemedText>
              </View>
              <ThemedText style={[styles.modernActionText, { color: colors.background, fontSize: Typography.sizes.base, fontWeight: Typography.weights.semibold }]}>
                Rate Experience
              </ThemedText>
            </View>
          </TouchableOpacity>
        </View>

        {/* Nearby Bathrooms */}
        <View style={styles.bathroomsSection}>
          <View style={styles.sectionHeader}>
            <ThemedText style={[styles.modernSectionTitle, { color: colors.text, fontSize: Typography.sizes['2xl'], fontWeight: Typography.weights.bold }]}>
              Nearby Bathrooms
            </ThemedText>
            <ThemedText style={[styles.sectionSubtitle, { color: colors.textSecondary, fontSize: Typography.sizes.sm }]}>
              {bathrooms.length} locations found
            </ThemedText>
          </View>
          {bathrooms.length === 0 ? (
            <View style={[styles.noBathroomsCard, { backgroundColor: colors.cardBackground, borderColor: colors.borderColor }]}>
              <ThemedText style={styles.noBathroomsText}>
                🚽 No bathrooms nearby yet—add one! 🚽
              </ThemedText>
              <ThemedText style={styles.noBathroomsSubtext}>
                Be the first to help fellow bathroom seekers in this area!
              </ThemedText>
            </View>
          ) : (
            bathrooms.map((bathroom) => (
              <TouchableOpacity 
                key={bathroom.id}
                style={[
                  styles.bathroomCard, 
                  { backgroundColor: colors.cardBackground },
                  Shadows.medium
                ]}
                onPress={() => setSelectedBathroom(bathroom)}
                activeOpacity={0.95}
              >
                {/* Header with gradient background for premium toilets */}
                <View style={[
                  styles.bathroomCardHeader,
                  (bathroom.price ?? 0) >= 1 && { 
                    backgroundColor: colors.premiumLight,
                    marginBottom: 12 
                  }
                ]}>
                  <View style={styles.bathroomMainInfo}>
                    <View style={styles.bathroomTitleRow}>
                      <ThemedText style={[styles.bathroomName, { fontSize: Typography.sizes.lg, fontWeight: Typography.weights.semibold }]}>
                        {bathroom.name}
                      </ThemedText>
                      <View style={[
                        styles.bathroomPrice, 
                        { 
                          backgroundColor: getBathroomTypeColor(bathroom.price ?? 0),
                          paddingHorizontal: 12,
                          paddingVertical: 6,
                          borderRadius: 20,
                        },
                        Shadows.small
                      ]}>
                        <ThemedText style={[styles.bathroomPriceText, { fontSize: Typography.sizes.sm, fontWeight: Typography.weights.bold }]} lightColor="#fff" darkColor="#fff">
                          {(bathroom.price ?? 0) === 0 ? 'FREE' : `$${(bathroom.price ?? 0).toFixed(2)}`}
                        </ThemedText>
                      </View>
                    </View>
                    
                    <View style={styles.bathroomMetrics}>
                      <View style={styles.metricItem}>
                        <ThemedText style={[styles.metricIcon, { color: colors.textMuted }]}>📍</ThemedText>
                        <ThemedText style={[styles.bathroomDistance, { color: colors.textSecondary, fontSize: Typography.sizes.sm }]}>
                          {bathroom.distance} away
                        </ThemedText>
                      </View>
                      <View style={styles.metricItem}>
                        <ThemedText style={[styles.metricIcon, { color: colors.warning }]}>⭐</ThemedText>
                        <ThemedText style={[styles.bathroomRating, { color: colors.textSecondary, fontSize: Typography.sizes.sm, fontWeight: Typography.weights.medium }]}>
                          {(bathroom.rating ?? 0).toFixed(1)}
                        </ThemedText>
                      </View>
                    </View>
                  </View>
                </View>
                
                {/* Amenities and Action */}
                <View style={styles.bathroomFooter}>
                  <View style={styles.bathroomAmenities}>
                    {bathroom.hasToiletPaper && (
                      <View style={[styles.amenityTag, { backgroundColor: colors.backgroundTertiary, borderRadius: 12 }]}>
                        <ThemedText style={[styles.amenityText, { fontSize: Typography.sizes.xs, color: colors.textSecondary }]}>
                          🧻 TP Available
                        </ThemedText>
                      </View>
                    )}
                    {bathroom.requirementDetails && (
                      <View style={[styles.amenityTag, { backgroundColor: colors.lowCostLight, borderRadius: 12 }]}>
                        <ThemedText style={[styles.amenityText, { fontSize: Typography.sizes.xs, color: colors.warning }]}>
                          ⚠️ Requirements
                        </ThemedText>
                      </View>
                    )}
                  </View>
                  <View style={styles.actionHint}>
                    <ThemedText style={[styles.tapHint, { color: colors.primary, fontSize: Typography.sizes.sm, fontWeight: Typography.weights.medium }]}>
                      View Details
                    </ThemedText>
                    <ThemedText style={[styles.arrow, { color: colors.primary }]}>→</ThemedText>
                  </View>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>

      {/* Bathroom Details Modal */}
      <Modal
        visible={selectedBathroom !== null}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setSelectedBathroom(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.cardBackground }]}>
            {selectedBathroom && (
              <>
                <View style={styles.modalHeader}>
                  <ThemedText style={styles.modalTitle}>{selectedBathroom.name}</ThemedText>
                  <TouchableOpacity 
                    style={[styles.closeButton, { backgroundColor: colors.accent }]}
                    onPress={() => setSelectedBathroom(null)}
                  >
                    <ThemedText style={styles.closeButtonText} lightColor="#fff" darkColor="#fff">✕</ThemedText>
                  </TouchableOpacity>
                </View>
                
                <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                  <View style={styles.modalSection}>
                    <ThemedText style={styles.modalSectionTitle}>📍 Location</ThemedText>
                    <ThemedText style={styles.modalText}>
                      {selectedBathroom.address || 'Address not available'}
                    </ThemedText>
                    <ThemedText style={styles.modalSubtext}>
                      {selectedBathroom.distance} away
                    </ThemedText>
                  </View>

                  <View style={styles.modalSection}>
                    <ThemedText style={styles.modalSectionTitle}>💰 Cost & Rating</ThemedText>
                    <View style={styles.modalRow}>
                      <View style={[styles.priceTag, { backgroundColor: getBathroomTypeColor(selectedBathroom.price ?? 0) }]}>
                        <ThemedText style={styles.priceTagText} lightColor="#fff" darkColor="#fff">
                          ${(selectedBathroom.price ?? 0).toFixed(2)}
                        </ThemedText>
                      </View>
                      <ThemedText style={styles.ratingText}>⭐ {selectedBathroom.rating ?? 0}/5</ThemedText>
                    </View>
                  </View>

                  {selectedBathroom.hasToiletPaper !== undefined && (
                    <View style={styles.modalSection}>
                      <ThemedText style={styles.modalSectionTitle}>🧻 Amenities</ThemedText>
                      <ThemedText style={styles.modalText}>
                        Toilet Paper: {selectedBathroom.hasToiletPaper ? '✅ Available' : '❌ Not Available'}
                      </ThemedText>
                    </View>
                  )}

                  {selectedBathroom.requirementDetails && (
                    <View style={styles.modalSection}>
                      <ThemedText style={styles.modalSectionTitle}>⚠️ Requirements</ThemedText>
                      <ThemedText style={styles.modalText}>
                        {selectedBathroom.requirementDetails}
                      </ThemedText>
                    </View>
                  )}

                  {selectedBathroom.additionalNotes && (
                    <View style={styles.modalSection}>
                      <ThemedText style={styles.modalSectionTitle}>📝 Additional Notes</ThemedText>
                      <ThemedText style={styles.modalText}>
                        {selectedBathroom.additionalNotes}
                      </ThemedText>
                    </View>
                  )}
                </ScrollView>

                <View style={styles.modalActions}>
                  {/* Show "Use Bathroom" button for paid toilets, "Get Directions" for free ones */}
                  {(selectedBathroom.price ?? 0) > 0 ? (
                    <TouchableOpacity 
                      style={[styles.actionButton, { backgroundColor: colors.primary }]}
                      onPress={() => handleUseBathroom(selectedBathroom)}
                    >
                      <ThemedText style={styles.actionButtonText} lightColor="#fff" darkColor="#fff">
                        💳 Use Bathroom (${(selectedBathroom.price ?? 0).toFixed(2)})
                      </ThemedText>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity 
                      style={[styles.actionButton, { backgroundColor: colors.free }]}
                      onPress={() => handleGetDirections(selectedBathroom)}
                    >
                      <ThemedText style={styles.actionButtonText} lightColor="#000" darkColor="#000">
                        🧭 Get Directions (FREE)
                      </ThemedText>
                    </TouchableOpacity>
                  )}
                  
                  <TouchableOpacity 
                    style={[styles.actionButton, { backgroundColor: colors.warning }]}
                    onPress={() => {
                      if (!user) {
                        Alert.alert('Sign in required', 'Please sign in to rate bathrooms.');
                        return;
                      }
                      // Store the bathroom to rate and close details modal
                      setBathroomToRate(selectedBathroom);
                      setSelectedBathroom(null);
                      
                      // Load user's previous rating if exists
                      if (selectedBathroom) {
                        getUserPreviousRating(selectedBathroom.id).then(prevRating => {
                          setUserPreviousRating(prevRating);
                          setSelectedRating(prevRating || 0);
                        });
                      }
                      
                      setTimeout(() => {
                        setIsRatingModalVisible(true);
                      }, 100);
                    }}
                  >
                    <ThemedText style={styles.actionButtonText} lightColor="#000" darkColor="#000">
                      ⭐ Rate This Place
                    </ThemedText>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Rating Modal */}
      <Modal
        visible={isRatingModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {
          setIsRatingModalVisible(false);
          setSelectedRating(0);
          setBathroomToRate(null);
          setUserPreviousRating(null);
        }}
      >
        <View style={styles.ratingModalOverlay}>
          <View style={[styles.ratingModalContent, { backgroundColor: colors.cardBackground }]}>
            <View style={styles.ratingModalHeader}>
              <ThemedText style={styles.ratingModalTitle}>
                🚽 Rate This Bathroom 🚽
              </ThemedText>
              <TouchableOpacity 
                style={[styles.closeButton, { backgroundColor: colors.accent }]}
                onPress={() => {
                  setIsRatingModalVisible(false);
                  setSelectedRating(0);
                  setBathroomToRate(null);
                  setUserPreviousRating(null);
                }}
              >
                <ThemedText style={styles.closeButtonText} lightColor="#fff" darkColor="#fff">✕</ThemedText>
              </TouchableOpacity>
            </View>
            
            <View style={styles.ratingModalBody}>
              <ThemedText style={styles.ratingQuestion}>
                {userPreviousRating 
                  ? `Update your rating for "${bathroomToRate?.name}"`
                  : `How was your experience at "${bathroomToRate?.name}"?`
                }
              </ThemedText>
              
              {userPreviousRating && (
                <ThemedText style={styles.previousRatingText}>
                  Your previous rating: {userPreviousRating} 🚽
                </ThemedText>
              )}
              
              <View style={styles.starsContainer}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <TouchableOpacity
                    key={star}
                    style={styles.starButton}
                    onPress={() => setSelectedRating(star)}
                  >
                    <ThemedText style={[
                      styles.starText,
                      { color: star <= selectedRating ? '#FFD700' : '#DDD' }
                    ]}>
                      🚽
                    </ThemedText>
                  </TouchableOpacity>
                ))}
              </View>
              
              <ThemedText style={styles.ratingDescription}>
                {selectedRating === 0 && 'Tap the toilets to rate!'}
                {selectedRating === 1 && '💩 Terrible - Avoid at all costs!'}
                {selectedRating === 2 && '😬 Poor - Not great, but desperate times...'}
                {selectedRating === 3 && '😐 Okay - Gets the job done'}
                {selectedRating === 4 && '😊 Good - Would use again!'}
                {selectedRating === 5 && '🌟 Excellent - Bathroom paradise!'}
              </ThemedText>
            </View>
            
            <View style={styles.ratingModalActions}>
              <TouchableOpacity 
                style={[styles.ratingActionButton, styles.cancelButton, { backgroundColor: colors.inputBackground }]}
                onPress={() => {
                  setIsRatingModalVisible(false);
                  setSelectedRating(0);
                  setBathroomToRate(null);
                  setUserPreviousRating(null);
                }}
              >
                <ThemedText style={styles.cancelButtonText}>Cancel</ThemedText>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[
                  styles.ratingActionButton, 
                  styles.submitButton, 
                  { 
                    backgroundColor: selectedRating > 0 ? colors.primary : colors.inputBackground,
                    opacity: selectedRating > 0 ? 1 : 0.5
                  }
                ]}
                onPress={handleRatingSubmit}
                disabled={selectedRating === 0 || isSubmittingRating}
              >
                <ThemedText style={[
                  styles.submitButtonText,
                  { color: selectedRating > 0 ? '#fff' : '#999' }
                ]}>
                  {isSubmittingRating ? 'Submitting...' : 'Submit Rating'}
                </ThemedText>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Add Bathroom Form Modal */}
      <AddBathroomForm
        visible={isAddBathroomModalVisible}
        onClose={() => setIsAddBathroomModalVisible(false)}
        onSubmit={handleBathroomFormSubmit}
      />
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
  mapSection: {
    height: 380,
    position: 'relative',
    marginTop: 0, // Remove top margin to extend to very top
    borderBottomWidth: 2,
    borderBottomColor: 'black',
  },
  map: {
    flex: 1,
  },
  mapPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  titleOverlay: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 60 : 40,
    left: 16,
    right: 16,
    zIndex: 1,
  },
  modernHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 16,
  },
  headerLeft: {
    flex: 1,
  },
  appTitle: {
    letterSpacing: -0.5,
  },
  appSubtitle: {
    marginTop: 2,
    opacity: 0.8,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  modernBalanceDisplay: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    minWidth: 80,
    alignItems: 'center',
  },
  balanceAmount: {
    letterSpacing: -0.5,
  },
  modernLocationButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  locationButtonText: {
    letterSpacing: 0.2,
  },
  // Legacy styles for compatibility
  overlayTitle: {
    display: 'none',
  },
  headerButtons: {
    display: 'none',
  },
  balanceDisplay: {
    display: 'none',
  },
  balanceText: {
    display: 'none',
  },
  locationButton: {
    display: 'none',
  },
  legendOverlay: {
    position: 'absolute',
    bottom: 15,
    left: 15,
    width: 120, // Fixed width instead of right positioning
    flexDirection: 'column',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#000',
    zIndex: 1,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 6,
    borderWidth: 1,
    borderColor: '#000',
  },
  legendText: {
    fontSize: 9,
    fontWeight: 'bold',
  },
  modernActionsGrid: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginTop: 24,
    marginBottom: 32,
    gap: 16,
  },
  modernActionButton: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  actionButtonContent: {
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 120,
  },
  actionIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  actionEmoji: {
    lineHeight: Typography.sizes['3xl'],
  },
  modernActionText: {
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  sectionHeader: {
    marginBottom: 20,
  },
  modernSectionTitle: {
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  sectionSubtitle: {
    opacity: 0.8,
  },
  // Legacy styles (hidden)
  mainActionsGrid: {
    display: 'none',
  },
  mainActionButton: {
    display: 'none',
  },
  mainActionIcon: {
    display: 'none',
  },
  mainActionText: {
    display: 'none',
  },
  bathroomsSection: {
    paddingHorizontal: 20,
    marginBottom: 30,
  },
  sectionTitle: {
    display: 'none', // Using modernSectionTitle instead
  },
  bathroomCard: {
    padding: 20,
    borderRadius: 20,
    marginBottom: 16,
    borderWidth: 0, // Remove border for cleaner look
  },
  bathroomCardHeader: {
    marginBottom: 8,
  },
  bathroomMainInfo: {
    flex: 1,
  },
  bathroomTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  bathroomName: {
    flex: 1,
    marginRight: 12,
    lineHeight: 24,
  },
  bathroomMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  metricItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metricIcon: {
    fontSize: 14,
  },
  bathroomSubInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bathroomDistance: {
    fontSize: 13,
    opacity: 0.8,
    fontWeight: '500',
  },
  bathroomRating: {
    fontSize: 13,
    fontWeight: '600',
  },
  bathroomPrice: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 70,
  },
  bathroomPriceText: {
    // Styles applied inline
  },
  bathroomFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 16,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.06)',
  },
  bathroomAmenities: {
    flexDirection: 'row',
    gap: 8,
  },
  amenityTag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 0,
  },
  amenityText: {
    fontWeight: '500',
  },
  actionHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tapHint: {
    // Styles applied inline
  },
  arrow: {
    fontSize: Typography.sizes.sm,
    opacity: 0.6,
    fontStyle: 'italic',
    fontWeight: '500',
  },
  recenterButton: {
    position: 'absolute',
    bottom: 15,
    right: 15,
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  recenterButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  noBathroomsCard: {
    padding: 20,
    borderRadius: 12,
    borderWidth: 2,
    marginBottom: 10,
    alignItems: 'center',
  },
  noBathroomsText: {
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  noBathroomsSubtext: {
    fontSize: 12,
    textAlign: 'center',
    opacity: 0.7,
  },
  mapButtonsContainer: {
    position: 'absolute',
    bottom: 15,
    right: 15,
    flexDirection: 'column',
    gap: 8,
    zIndex: 1,
  },
  mapButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    maxHeight: '85%',
    borderWidth: 0, // Remove harsh borders
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.25,
    shadowRadius: 32,
    elevation: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 0, // Remove border
  },
  modalTitle: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    flex: 1,
    marginRight: 12,
    letterSpacing: -0.5,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 0, // Remove border for cleaner look
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.8,
  },
  closeButtonText: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.medium,
  },
  modalBody: {
    maxHeight: 450,
    paddingBottom: 8,
  },
  modalSection: {
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 0, // Remove all borders for cleaner look
    marginBottom: 4,
  },
  modalSectionTitle: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    marginBottom: 8,
    letterSpacing: -0.2,
  },
  modalText: {
    fontSize: Typography.sizes.base,
    lineHeight: 22,
    opacity: 0.8,
  },
  modalSubtext: {
    fontSize: Typography.sizes.sm,
    opacity: 0.6,
    marginTop: 4,
    fontWeight: Typography.weights.medium,
  },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priceTag: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 0,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  priceTagText: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
  },
  ratingText: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.medium,
    opacity: 0.8,
  },
  modalActions: {
    flexDirection: 'column',
    padding: 24,
    gap: 12,
    paddingTop: 16,
  },
  actionButton: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 16,
    borderWidth: 0,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  actionButtonText: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    letterSpacing: -0.2,
  },
  ratingModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    zIndex: 9999,
  },
  ratingModalContent: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 24,
    borderWidth: 0,
    zIndex: 10000,
    elevation: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 24,
  },
  ratingModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 16,
    borderBottomWidth: 0,
  },
  ratingModalTitle: {
    fontSize: Typography.sizes['2xl'],
    fontWeight: Typography.weights.bold,
    flex: 1,
    textAlign: 'center',
    marginRight: 12,
    letterSpacing: -0.5,
  },
  ratingModalBody: {
    paddingHorizontal: 24,
    paddingVertical: 20,
    alignItems: 'center',
  },
  ratingQuestion: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.medium,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 24,
    opacity: 0.9,
  },
  previousRatingText: {
    fontSize: Typography.sizes.sm,
    textAlign: 'center',
    marginBottom: 20,
    fontStyle: 'italic',
    opacity: 0.6,
    fontWeight: Typography.weights.medium,
  },
  starsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 24,
    gap: 8,
    paddingVertical: 8,
  },
  starButton: {
    padding: 12,
    borderRadius: 16,
    backgroundColor: 'transparent',
    transition: 'all 0.2s ease',
  },
  starText: {
    fontSize: 36,
    textShadow: '0 2px 4px rgba(0,0,0,0.1)',
  },
  ratingDescription: {
    fontSize: Typography.sizes.base,
    textAlign: 'center',
    fontStyle: 'italic',
    minHeight: 48,
    lineHeight: 22,
    opacity: 0.8,
    marginBottom: 8,
  },
  ratingModalActions: {
    flexDirection: 'row',
    padding: 24,
    gap: 12,
    borderTopWidth: 0,
    paddingTop: 16,
  },
  ratingActionButton: {
    flex: 1,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 16,
    borderWidth: 0,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  cancelButton: {
    // backgroundColor set dynamically
  },
  submitButton: {
    // backgroundColor set dynamically
  },
  cancelButtonText: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.medium,
    opacity: 0.8,
  },
  submitButtonText: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semibold,
    letterSpacing: -0.2,
  },
});
