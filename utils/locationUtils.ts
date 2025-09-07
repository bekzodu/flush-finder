import * as Location from 'expo-location';
import { PostLocation } from './firebaseUtils';

export interface LocationPermissionResult {
  granted: boolean;
  error?: string;
}

export const requestLocationPermission = async (): Promise<LocationPermissionResult> => {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    return {
      granted: status === 'granted',
      error: status !== 'granted' ? 'Location permission denied' : undefined,
    };
  } catch (error) {
    console.error('Error requesting location permission:', error);
    return {
      granted: false,
      error: 'Failed to request location permission',
    };
  }
};

export const getCurrentLocation = async (): Promise<PostLocation | null> => {
  try {
    // Check permission first
    const permissionResult = await requestLocationPermission();
    if (!permissionResult.granted) {
      console.warn('Location permission not granted');
      return null;
    }

    // Get current position
    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
      timeInterval: 10000, // 10 seconds
    });

    // Get address from coordinates
    let address = '';
    let city = '';
    let country = '';

    try {
      const reverseGeocode = await Location.reverseGeocodeAsync({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });

      if (reverseGeocode && reverseGeocode.length > 0) {
        const result = reverseGeocode[0];
        address = [
          result.streetNumber,
          result.street,
          result.district,
        ].filter(Boolean).join(' ');
        city = result.city || result.subregion || '';
        country = result.country || '';
      }
    } catch (geocodeError) {
      console.warn('Failed to get address from coordinates:', geocodeError);
    }

    return {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
      address: address || undefined,
      city: city || undefined,
      country: country || undefined,
    };
  } catch (error) {
    console.error('Error getting current location:', error);
    return null;
  }
};

export const formatLocationString = (location: PostLocation): string => {
  const parts = [];
  
  if (location.address) {
    parts.push(location.address);
  }
  
  if (location.city) {
    parts.push(location.city);
  }
  
  if (location.country && location.country !== location.city) {
    parts.push(location.country);
  }
  
  return parts.length > 0 ? parts.join(', ') : `${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`;
};

export const getLocationDistance = (loc1: PostLocation, loc2: PostLocation): number => {
  const R = 6371; // Radius of the Earth in kilometers
  const dLat = (loc2.latitude - loc1.latitude) * Math.PI / 180;
  const dLon = (loc2.longitude - loc1.longitude) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(loc1.latitude * Math.PI / 180) * Math.cos(loc2.latitude * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  const d = R * c; // Distance in kilometers
  return d;
};
