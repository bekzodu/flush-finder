import AddBathroomForm, { BathroomFormData } from '@/components/AddBathroomForm';
import { MapComponent, MarkerComponent } from '@/components/MapComponent';
import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { db } from '@/config/firebase';
import { Colors } from '@/constants/Colors';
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
  const { user } = useAuth();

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

  const loadNearbyBathrooms = async () => {
    if (!location) return;
    
    const results = await fetchNearbyBathrooms(
      db,
      location.latitude,
      location.longitude,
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
    try {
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
      console.error('Error opening maps:', error);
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
        
        {/* Title overlay at top center */}
        <View style={styles.titleOverlay}>
          <ThemedText style={styles.overlayTitle}>
            🗺️ MISSION: IMPOSSIBLE BOWEL 🗺️
          </ThemedText>
          {!locationPermission && (
            <TouchableOpacity 
              style={[styles.locationButton, { backgroundColor: colors.warning }]}
              onPress={requestLocationPermission}
            >
              <ThemedText style={styles.locationButtonText} lightColor="#000" darkColor="#000">
                HELP ME PEE!
              </ThemedText>
            </TouchableOpacity>
          )}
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

        {/* Main Action Buttons */}
        <View style={styles.mainActionsGrid}>
          <TouchableOpacity 
            style={[styles.mainActionButton, { backgroundColor: colors.warning }]}
            onPress={handleAddBathroom}
          >
            <ThemedText style={styles.mainActionIcon}>🚽➕</ThemedText>
            <ThemedText style={styles.mainActionText} lightColor="#000" darkColor="#000">
              ADD BATHROOM
            </ThemedText>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.mainActionButton, { backgroundColor: colors.accent }]}
            onPress={handleRateLastVisit}
          >
            <ThemedText style={styles.mainActionIcon} lightColor="#fff" darkColor="#fff">⭐💩</ThemedText>
            <ThemedText style={styles.mainActionText} lightColor="#fff" darkColor="#fff">
              RATE MY BATHROOM ADVENTURE
            </ThemedText>
          </TouchableOpacity>
        </View>


        {/* Nearby Bathrooms */}
        <View style={styles.bathroomsSection}>
          <ThemedText style={styles.sectionTitle}>🎯 RELIEF HEADQUARTERS 🎯</ThemedText>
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
                style={[styles.bathroomCard, { backgroundColor: colors.cardBackground, borderColor: colors.borderColor }]}
                onPress={() => setSelectedBathroom(bathroom)}
                activeOpacity={0.7}
              >
                <View style={styles.bathroomCardHeader}>
                  <View style={styles.bathroomMainInfo}>
                    <ThemedText style={styles.bathroomName}>{bathroom.name}</ThemedText>
                    <View style={styles.bathroomSubInfo}>
                      <ThemedText style={styles.bathroomDistance}>📍 {bathroom.distance} away</ThemedText>
                      <ThemedText style={styles.bathroomRating}>⭐ {(bathroom.rating ?? 0).toFixed(1)}</ThemedText>
                    </View>
                  </View>
                  <View style={[styles.bathroomPrice, { backgroundColor: getBathroomTypeColor(bathroom.price ?? 0) }]}>
                    <ThemedText style={styles.bathroomPriceText} lightColor="#fff" darkColor="#fff">
                      ${(bathroom.price ?? 0).toFixed(2)}
                    </ThemedText>
                  </View>
                </View>
                
                {/* Additional info row */}
                <View style={styles.bathroomFooter}>
                  <View style={styles.bathroomAmenities}>
                    {bathroom.hasToiletPaper && (
                      <View style={styles.amenityTag}>
                        <ThemedText style={styles.amenityText}>🧻 TP</ThemedText>
                      </View>
                    )}
                    {bathroom.requirementDetails && (
                      <View style={styles.amenityTag}>
                        <ThemedText style={styles.amenityText}>⚠️ Req</ThemedText>
                      </View>
                    )}
                  </View>
                  <ThemedText style={styles.tapHint}>Tap for details →</ThemedText>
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
                  <TouchableOpacity 
                    style={[styles.actionButton, { backgroundColor: colors.primary }]}
                    onPress={() => handleGetDirections(selectedBathroom)}
                  >
                    <ThemedText style={styles.actionButtonText} lightColor="#fff" darkColor="#fff">
                      🧭 Get Directions
                    </ThemedText>
                  </TouchableOpacity>
                  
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
    top: Platform.OS === 'ios' ? 64 : 44, // Account for status bar + extra space
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 15,
    zIndex: 1,
  },
  overlayTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    letterSpacing: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#000',
    textAlign: 'center',
    flex: 1,
    marginRight: 10,
  },
  locationButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#000',
  },
  locationButtonText: {
    fontSize: 10,
    fontWeight: 'bold',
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
  mainActionsGrid: {
    flexDirection: 'row',
    paddingHorizontal: 15,
    marginTop: 20,
    marginBottom: 20,
    justifyContent: 'space-between',
  },
  mainActionButton: {
    width: '48%',
    aspectRatio: 1.5,
    padding: 20,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainActionIcon: {
    fontSize: 28,
    marginBottom: 12,
    textAlign: 'center',
    lineHeight: 32,
  },
  mainActionText: {
    fontSize: 11,
    fontWeight: 'bold',
    textAlign: 'center',
    letterSpacing: 0.5,
    lineHeight: 14,
  },
  bathroomsSection: {
    paddingHorizontal: 15,
    marginBottom: 30,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 15,
    letterSpacing: 1,
  },
  bathroomCard: {
    padding: 18,
    borderRadius: 16,
    borderWidth: 2,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  bathroomCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  bathroomMainInfo: {
    flex: 1,
    marginRight: 12,
  },
  bathroomName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 6,
    lineHeight: 20,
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
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#000',
    minWidth: 60,
    alignItems: 'center',
  },
  bathroomPriceText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  bathroomFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.1)',
  },
  bathroomAmenities: {
    flexDirection: 'row',
    gap: 6,
  },
  amenityTag: {
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.1)',
  },
  amenityText: {
    fontSize: 10,
    fontWeight: '600',
    opacity: 0.8,
  },
  tapHint: {
    fontSize: 11,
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
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
    borderWidth: 2,
    borderColor: '#000',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 2,
    borderBottomColor: '#000',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    flex: 1,
    marginRight: 10,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  modalBody: {
    maxHeight: 400,
  },
  modalSection: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0, 0, 0, 0.1)',
  },
  modalSectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  modalText: {
    fontSize: 14,
    lineHeight: 20,
  },
  modalSubtext: {
    fontSize: 12,
    opacity: 0.7,
    marginTop: 4,
  },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priceTag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#000',
  },
  priceTagText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  ratingText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  modalActions: {
    flexDirection: 'row',
    padding: 20,
    gap: 10,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  ratingModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    zIndex: 9999,
  },
  ratingModalContent: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#000',
    zIndex: 10000,
    elevation: 10,
  },
  ratingModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 2,
    borderBottomColor: '#000',
  },
  ratingModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    flex: 1,
    textAlign: 'center',
    marginRight: 10,
  },
  ratingModalBody: {
    padding: 20,
    alignItems: 'center',
  },
  ratingQuestion: {
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20,
  },
  previousRatingText: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 15,
    fontStyle: 'italic',
    opacity: 0.8,
  },
  starsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 20,
    gap: 10,
  },
  starButton: {
    padding: 5,
  },
  starText: {
    fontSize: 32,
  },
  ratingDescription: {
    fontSize: 14,
    textAlign: 'center',
    fontStyle: 'italic',
    minHeight: 40,
  },
  ratingModalActions: {
    flexDirection: 'row',
    padding: 20,
    gap: 10,
    borderTopWidth: 2,
    borderTopColor: '#000',
  },
  ratingActionButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
  },
  cancelButton: {
    // backgroundColor set dynamically
  },
  submitButton: {
    // backgroundColor set dynamically
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  submitButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
});
