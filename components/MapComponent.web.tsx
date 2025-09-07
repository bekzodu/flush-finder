import React from 'react';
import { View, StyleSheet } from 'react-native';
import { ThemedText } from './ThemedText';

type MapComponentProps = {
  style: any;
  region: {
    latitude: number;
    longitude: number;
    latitudeDelta: number;
    longitudeDelta: number;
  };
  showsUserLocation?: boolean;
  showsMyLocationButton?: boolean;
  showsCompass?: boolean;
  showsScale?: boolean;
  mapType?: string;
  minZoomLevel?: number;
  maxZoomLevel?: number;
  showsPointsOfInterest?: boolean;
  showsBuildings?: boolean;
  showsIndoors?: boolean;
  showsTraffic?: boolean;
  customMapStyle?: any[];
  children?: React.ReactNode;
  onRef?: (ref: any) => void;
};

export const MapComponent = React.forwardRef<any, MapComponentProps>(
  (props, ref) => {
    // Web fallback - show a placeholder
    return (
      <View style={[props.style, styles.webMapPlaceholder]}>
        <ThemedText style={styles.webMapText}>
          🗺️ Map View (Web Preview)
        </ThemedText>
        <ThemedText style={styles.webMapSubtext}>
          Install the mobile app for full map functionality
        </ThemedText>
        {props.children}
      </View>
    );
  }
);

type MarkerComponentProps = {
  coordinate: {
    latitude: number;
    longitude: number;
  };
  title?: string;
  description?: string;
  pinColor?: string;
};

export const MarkerComponent: React.FC<MarkerComponentProps> = (props) => {
  // Web fallback - show a simple marker representation
  return (
    <View style={[styles.webMarker, { backgroundColor: props.pinColor || '#2563eb' }]}>
      <ThemedText style={styles.webMarkerText}>📍</ThemedText>
    </View>
  );
};

const styles = StyleSheet.create({
  webMapPlaceholder: {
    backgroundColor: '#f0f9ff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#2563eb',
    borderStyle: 'dashed',
    borderRadius: 8,
  },
  webMapText: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#2563eb',
  },
  webMapSubtext: {
    fontSize: 12,
    color: '#6b7280',
    textAlign: 'center',
  },
  webMarker: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  webMarkerText: {
    fontSize: 16,
  },
});
