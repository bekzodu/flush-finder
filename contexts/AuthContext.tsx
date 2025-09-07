import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AuthError,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  User
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { auth, db } from '../config/firebase';

export type UserData = {
  firstName: string;
  lastName: string;
  username?: string;
  bestBathroomTime: string;
  dailyVisits: string;
  age: string;
  email: string;
  balance: number;
  createdAt: Date;
  updatedAt: Date;
};

type AuthContextType = {
  user: User | null;
  userData: UserData | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, userData: Omit<UserData, 'email' | 'createdAt' | 'updatedAt' | 'balance'>) => Promise<void>;
  signOutUser: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  updateUserData: (data: Partial<UserData>) => Promise<void>;
  addFunds: (amount: number) => Promise<void>;
  chargeFunds: (amount: number) => Promise<boolean>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Storage keys
const STORAGE_KEYS = {
  USER_DATA: '@reststop_user_data',
} as const;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);

  // Load cached user data on app start - ONLY ONCE
  useEffect(() => {
    const loadCachedData = async () => {
      try {
        const cachedUserData = await AsyncStorage.getItem(STORAGE_KEYS.USER_DATA);
        
        if (cachedUserData) {
          const parsedData = JSON.parse(cachedUserData);
          // Convert date strings back to Date objects
          if (parsedData.createdAt) {
            parsedData.createdAt = new Date(parsedData.createdAt);
          }
          if (parsedData.updatedAt) {
            parsedData.updatedAt = new Date(parsedData.updatedAt);
          }
          setUserData(parsedData);
          console.log('🔐 AUTH DEBUG: Loaded cached user data:', { 
            firstName: parsedData.firstName, 
            lastName: parsedData.lastName,
            email: parsedData.email 
          });
        }
      } catch (error) {
        console.error('🔐 AUTH DEBUG: Error loading cached data:', error);
      }
    };

    loadCachedData();
  }, []); // Empty dependency array - runs only once

  // Set up Firebase Auth state listener - ONLY ONCE
  useEffect(() => {
    console.log('🔐 AUTH DEBUG: Setting up auth state listener (ONE TIME ONLY)');
    
    // Firebase Auth automatically handles persistence in React Native
    // No need to manually set persistence
    
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      console.log('🔐 AUTH DEBUG: Auth state changed, user:', firebaseUser?.uid || 'null');
      
      setUser(firebaseUser);
      
      if (firebaseUser) {
        console.log('🔐 AUTH DEBUG: User logged in, fetching user data from Firestore');
        // Fetch user data from Firestore
        try {
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          console.log('🔐 AUTH DEBUG: Firestore query completed, document exists:', userDoc.exists());
          
          if (userDoc.exists()) {
            const data = userDoc.data() as UserData;
            // Convert Firestore timestamps to Date objects
            if (data.createdAt && typeof data.createdAt !== 'object') {
              data.createdAt = new Date(data.createdAt);
            }
            if (data.updatedAt && typeof data.updatedAt !== 'object') {
              data.updatedAt = new Date(data.updatedAt);
            }
            
            // Initialize balance for existing users who don't have one
            if (typeof data.balance !== 'number') {
              data.balance = 10.00; // Give existing users $10 starting balance
              // Update Firestore with the new balance
              await setDoc(doc(db, 'users', firebaseUser.uid), { balance: data.balance }, { merge: true });
              console.log('💰 BALANCE DEBUG: Initialized balance for existing user');
            }
            
            console.log('🔐 AUTH DEBUG: User data fetched:', { 
              firstName: data.firstName, 
              lastName: data.lastName,
              email: data.email,
              balance: data.balance 
            });
            
            setUserData(data);
            
            // Cache user data locally
            try {
              await AsyncStorage.setItem(STORAGE_KEYS.USER_DATA, JSON.stringify(data));
              console.log('🔐 AUTH DEBUG: User data cached successfully');
            } catch (cacheError) {
              console.error('🔐 AUTH DEBUG: Error caching user data:', cacheError);
            }
          } else {
            console.log('🔐 AUTH DEBUG: No user document found in Firestore');
            setUserData(null);
            await AsyncStorage.removeItem(STORAGE_KEYS.USER_DATA);
          }
        } catch (error) {
          console.error('🔐 AUTH DEBUG: Error fetching user data:', error);
          // If we have cached data and there's a network error, use cached data
          if (!userData) {
            try {
              const cachedData = await AsyncStorage.getItem(STORAGE_KEYS.USER_DATA);
              if (cachedData) {
                const parsedData = JSON.parse(cachedData);
                if (parsedData.createdAt) {
                  parsedData.createdAt = new Date(parsedData.createdAt);
                }
                if (parsedData.updatedAt) {
                  parsedData.updatedAt = new Date(parsedData.updatedAt);
                }
                setUserData(parsedData);
                console.log('🔐 AUTH DEBUG: Using cached user data due to network error');
              }
            } catch (cacheError) {
              console.error('🔐 AUTH DEBUG: Error loading cached data:', cacheError);
            }
          }
        }
      } else {
        console.log('🔐 AUTH DEBUG: User logged out, clearing user data');
        setUserData(null);
        // Clear cached data
        try {
          await AsyncStorage.removeItem(STORAGE_KEYS.USER_DATA);
          console.log('🔐 AUTH DEBUG: Cached user data cleared');
        } catch (error) {
          console.error('🔐 AUTH DEBUG: Error clearing cached data:', error);
        }
      }
      
      console.log('🔐 AUTH DEBUG: Setting loading to false');
      setLoading(false);
    });

    // Return cleanup function
    return () => {
      console.log('🔐 AUTH DEBUG: Cleaning up auth state listener');
      unsubscribe();
    };
  }, []); // Empty dependency array - runs only once

  const signIn = async (email: string, password: string) => {
    console.log('🔐 AUTH DEBUG: signIn called with email:', email);
    
    try {
      console.log('🔐 AUTH DEBUG: Attempting Firebase signInWithEmailAndPassword');
      const result = await signInWithEmailAndPassword(auth, email, password);
      console.log('🔐 AUTH DEBUG: Firebase signIn successful, user:', result.user?.uid);
      
      // Don't set loading here - let onAuthStateChanged handle it
      // The onAuthStateChanged listener will handle the rest
    } catch (error) {
      console.error('🔐 AUTH DEBUG: Firebase signIn error:', error);
      const authError = error as AuthError;
      setLoading(false);
      throw new Error(getAuthErrorMessage(authError.code));
    }
  };

  const signUp = async (
    email: string, 
    password: string, 
    userData: Omit<UserData, 'email' | 'createdAt' | 'updatedAt' | 'balance'>
  ) => {
    try {
      setLoading(true);
      const result = await createUserWithEmailAndPassword(auth, email, password);
      
      // Update user profile with name
      await updateProfile(result.user, {
        displayName: `${userData.firstName} ${userData.lastName}`
      });
      
      // Store additional user data in Firestore
      const defaultUsername = `${userData.firstName}${userData.lastName}`.toLowerCase();
      const userDataWithTimestamps: UserData = {
        ...userData,
        username: (userData as any).username || defaultUsername,
        email,
        balance: 10.00, // Start with $10 free credit
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      
      await setDoc(doc(db, 'users', result.user.uid), userDataWithTimestamps);
      
      console.log('🔐 AUTH DEBUG: User created successfully, onAuthStateChanged will handle the rest');
    } catch (error) {
      const authError = error as AuthError;
      setLoading(false);
      throw new Error(getAuthErrorMessage(authError.code));
    }
  };

  const signOutUser = async () => {
    try {
      console.log('🔐 AUTH DEBUG: Signing out user');
      await signOut(auth);
      setUserData(null);
      
      // Clear cached data
      await AsyncStorage.removeItem(STORAGE_KEYS.USER_DATA);
      console.log('🔐 AUTH DEBUG: User signed out and cache cleared');
    } catch (error) {
      const authError = error as AuthError;
      console.error('🔐 AUTH DEBUG: Sign out error:', error);
      throw new Error(getAuthErrorMessage(authError.code));
    }
  };

  const updateUserData = async (data: Partial<UserData>) => {
    if (!user) throw new Error('No user logged in');
    
    try {
      const updatedData = {
        ...data,
        updatedAt: new Date(),
      };
      
      await setDoc(doc(db, 'users', user.uid), updatedData, { merge: true });

      // If name fields are updated, reflect in Firebase Auth displayName
      try {
        const newFirst = data.firstName ?? userData?.firstName;
        const newLast = data.lastName ?? userData?.lastName;
        if (newFirst || newLast) {
          const newDisplayName = `${newFirst ?? ''} ${newLast ?? ''}`.trim();
          if (newDisplayName.length > 0) {
            await updateProfile(user, { displayName: newDisplayName });
          }
        }
      } catch (profileErr) {
        console.warn('Warning: could not update Firebase Auth displayName:', profileErr);
      }
      
      if (userData) {
        const newUserData = { ...userData, ...updatedData };
        setUserData(newUserData);
        
        // Update cached data
        try {
          await AsyncStorage.setItem(STORAGE_KEYS.USER_DATA, JSON.stringify(newUserData));
          console.log('🔐 AUTH DEBUG: Updated user data cached successfully');
        } catch (cacheError) {
          console.error('🔐 AUTH DEBUG: Error caching updated user data:', cacheError);
        }
      }
    } catch (error) {
      console.error('Error updating user data:', error);
      throw new Error('Failed to update user data');
    }
  };

  const signInWithGoogle = async () => {
    throw new Error('Google Sign-In not implemented yet. Please use email/password authentication.');
  };

  const addFunds = async (amount: number) => {
    if (!user) throw new Error('No user logged in');
    
    try {
      const newBalance = (userData?.balance || 0) + amount;
      const updatedData = {
        balance: newBalance,
        updatedAt: new Date(),
      };
      
      await setDoc(doc(db, 'users', user.uid), updatedData, { merge: true });
      
      // Update local state
      if (userData) {
        const newUserData = { ...userData, ...updatedData };
        setUserData(newUserData);
        
        // Update cached data
        try {
          await AsyncStorage.setItem(STORAGE_KEYS.USER_DATA, JSON.stringify(newUserData));
          console.log('💰 BALANCE DEBUG: Added funds and updated cache');
        } catch (cacheError) {
          console.error('💰 BALANCE DEBUG: Error caching balance update:', cacheError);
        }
      }
    } catch (error) {
      console.error('Error adding funds:', error);
      throw new Error('Failed to add funds');
    }
  };

  const chargeFunds = async (amount: number): Promise<boolean> => {
    if (!user) throw new Error('No user logged in');
    
    const currentBalance = userData?.balance || 0;
    if (currentBalance < amount) {
      return false; // Insufficient funds
    }
    
    try {
      const newBalance = currentBalance - amount;
      const updatedData = {
        balance: newBalance,
        updatedAt: new Date(),
      };
      
      await setDoc(doc(db, 'users', user.uid), updatedData, { merge: true });
      
      // Update local state
      if (userData) {
        const newUserData = { ...userData, ...updatedData };
        setUserData(newUserData);
        
        // Update cached data
        try {
          await AsyncStorage.setItem(STORAGE_KEYS.USER_DATA, JSON.stringify(newUserData));
          console.log('💰 BALANCE DEBUG: Charged funds and updated cache');
        } catch (cacheError) {
          console.error('💰 BALANCE DEBUG: Error caching balance update:', cacheError);
        }
      }
      
      return true; // Successfully charged
    } catch (error) {
      console.error('Error charging funds:', error);
      throw new Error('Failed to charge funds');
    }
  };

  const value = {
    user,
    userData,
    loading,
    signIn,
    signUp,
    signOutUser,
    signInWithGoogle,
    updateUserData,
    addFunds,
    chargeFunds,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// Helper function to convert Firebase auth error codes to user-friendly messages
function getAuthErrorMessage(errorCode: string): string {
  switch (errorCode) {
    case 'auth/user-not-found':
      return 'No account found with this email address.';
    case 'auth/wrong-password':
      return 'Incorrect password. Please try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please try again later.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your connection and try again.';
    case 'auth/invalid-credential':
      return 'Invalid email or password. Please check your credentials.';
    default:
      return 'An error occurred during authentication. Please try again.';
  }
}
