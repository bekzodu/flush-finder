import React from 'react';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';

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
  mapType?: 'standard' | 'satellite' | 'hybrid' | 'terrain';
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
    // Native platforms - use actual MapView
    return (
      <MapView
        ref={ref}
        style={props.style}
        provider={PROVIDER_GOOGLE}
        region={props.region}
        showsUserLocation={props.showsUserLocation}
        showsMyLocationButton={props.showsMyLocationButton}
        showsCompass={props.showsCompass}
        showsScale={props.showsScale}
        mapType={props.mapType}
        minZoomLevel={props.minZoomLevel}
        maxZoomLevel={props.maxZoomLevel}
        showsPointsOfInterest={props.showsPointsOfInterest}
        showsBuildings={props.showsBuildings}
        showsIndoors={props.showsIndoors}
        showsTraffic={props.showsTraffic}
        customMapStyle={props.customMapStyle}
      >
        {props.children}
      </MapView>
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
  onPress?: () => void;
};

export const MarkerComponent: React.FC<MarkerComponentProps> = (props) => {
  // Native platforms - use actual Marker
  return (
    <Marker
      coordinate={props.coordinate}
      title={props.title}
      description={props.description}
      pinColor={props.pinColor}
      onPress={props.onPress}
    />
  );
};
