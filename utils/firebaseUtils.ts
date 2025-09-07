import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { UserData } from '../contexts/AuthContext';
import { cacheManager } from './cacheManager';

// User data operations
export const getUserData = async (userId: string): Promise<UserData | null> => {
  try {
    const userDoc = await getDoc(doc(db, 'users', userId));
    if (userDoc.exists()) {
      return userDoc.data() as UserData;
    }
    return null;
  } catch (error) {
    console.error('Error fetching user data:', error);
    throw error;
  }
};

export const createUserData = async (userId: string, userData: UserData): Promise<void> => {
  try {
    await setDoc(doc(db, 'users', userId), userData);
  } catch (error) {
    console.error('Error creating user data:', error);
    throw error;
  }
};

export const updateUserData = async (userId: string, userData: Partial<UserData>): Promise<void> => {
  try {
    await updateDoc(doc(db, 'users', userId), {
      ...userData,
      updatedAt: new Date(),
    });
  } catch (error) {
    console.error('Error updating user data:', error);
    throw error;
  }
};

export const deleteUserData = async (userId: string): Promise<void> => {
  try {
    await deleteDoc(doc(db, 'users', userId));
  } catch (error) {
    console.error('Error deleting user data:', error);
    throw error;
  }
};

// Example function for future bathroom/toilet location features
export interface BathroomLocation {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  rating: number;
  amenities: string[];
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export const getBathroomsNearby = async (latitude: number, longitude: number, radiusKm: number = 5): Promise<BathroomLocation[]> => {
  try {
    // This is a simplified version - in a real app, you'd use geohashing or Firebase's geospatial queries
    const bathroomsRef = collection(db, 'bathrooms');
    const q = query(bathroomsRef);
    const querySnapshot = await getDocs(q);
    
    const bathrooms: BathroomLocation[] = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data() as BathroomLocation;
      // Simple distance calculation (you'd want to use a proper geospatial library)
      const distance = calculateDistance(latitude, longitude, data.latitude, data.longitude);
      if (distance <= radiusKm) {
        bathrooms.push({ ...data, id: doc.id });
      }
    });
    
    return bathrooms;
  } catch (error) {
    console.error('Error fetching nearby bathrooms:', error);
    throw error;
  }
};

// Post and Comments interfaces
export interface ToiletInfo {
  id: string;
  name: string;
  address: string;
  latitude?: number;
  longitude?: number;
}

export interface PostLocation {
  latitude: number;
  longitude: number;
  address?: string;
  city?: string;
  country?: string;
}

export interface Post {
  id: string;
  userId: string;
  username: string;
  content: string;
  rating?: number;
  location?: PostLocation;
  timestamp: Date;
  likes: number;
  commentsCount: number;
  toiletInfo?: ToiletInfo;
}

export interface Comment {
  id: string;
  postId: string;
  userId: string;
  username: string;
  content: string;
  timestamp: Date;
}

// Post operations
export const createPost = async (userId: string, postData: {
  content: string;
  rating?: number;
  location?: PostLocation;
  toiletInfo?: ToiletInfo;
}): Promise<string> => {
  try {
    // Get user data for username
    const userData = await getUserData(userId);
    if (!userData) {
      throw new Error('User data not found');
    }

    const username = `${userData.firstName} ${userData.lastName}`;
    
    const newPost = {
      userId,
      username,
      content: postData.content,
      rating: postData.rating || null,
      location: postData.location || null,
      timestamp: serverTimestamp(),
      likes: 0,
      commentsCount: 0,
      toiletInfo: postData.toiletInfo || null,
    };
    
    // Create post in user's posts sub-collection
    const userPostsRef = collection(db, 'users', userId, 'posts');
    const userDocRef = await addDoc(userPostsRef, newPost);
    
    // Also create in global posts collection for efficient social feed queries
    try {
      const globalPostsRef = collection(db, 'posts');
      await setDoc(doc(globalPostsRef, userDocRef.id), {
        ...newPost,
        originalPath: `users/${userId}/posts/${userDocRef.id}`, // Reference to original
      });
    } catch (globalError) {
      console.warn('Could not create global post entry:', globalError);
      // Continue - the post still exists in user's collection
    }
    
    return userDocRef.id;
  } catch (error) {
    console.error('Error creating post:', error);
    throw error;
  }
};

export const getUserPosts = async (userId: string): Promise<Post[]> => {
  try {
    const userPostsRef = collection(db, 'users', userId, 'posts');
    const q = query(userPostsRef, orderBy('timestamp', 'desc'));
    const querySnapshot = await getDocs(q);
    
    const posts: Post[] = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      posts.push({
        id: doc.id,
        userId: data.userId,
        username: data.username,
        content: data.content,
        rating: data.rating,
        location: data.location,
        timestamp: data.timestamp?.toDate() || new Date(),
        likes: data.likes || 0,
        commentsCount: data.commentsCount || 0,
        toiletInfo: data.toiletInfo,
      });
    });
    
    return posts;
  } catch (error) {
    console.error('Error fetching user posts:', error);
    throw error;
  }
};

export const getAllPosts = async (limitCount: number = 50, useCache: boolean = true): Promise<Post[]> => {
  try {
    // Check cache first
    if (useCache) {
      const cachedPosts = cacheManager.getCachedPosts();
      if (cachedPosts && cachedPosts.length > 0) {
        return cachedPosts.slice(0, limitCount);
      }
    }

    // For better performance, we'll create a global posts collection that mirrors user posts
    // This is a more scalable approach for social feeds
    const globalPostsRef = collection(db, 'posts');
    const q = query(globalPostsRef, orderBy('timestamp', 'desc'), limit(limitCount));
    const querySnapshot = await getDocs(q);
    
    const posts: Post[] = [];
    
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      posts.push({
        id: doc.id,
        userId: data.userId,
        username: data.username,
        content: data.content,
        rating: data.rating,
        location: data.location,
        timestamp: data.timestamp?.toDate() || new Date(),
        likes: data.likes || 0,
        commentsCount: data.commentsCount || 0,
        toiletInfo: data.toiletInfo,
      });
    });
    
    // Cache the results
    if (useCache) {
      cacheManager.setCachedPosts(posts, posts.length === limitCount);
    }
    
    return posts;
  } catch (error) {
    console.error('Error fetching all posts:', error);
    // Fallback to the old method if global posts collection doesn't exist yet
    return await getAllPostsFallback(limitCount);
  }
};

// Fallback method for getting posts from user sub-collections
const getAllPostsFallback = async (limitCount: number = 50): Promise<Post[]> => {
  try {
    const usersRef = collection(db, 'users');
    const usersSnapshot = await getDocs(usersRef);
    
    const allPosts: Post[] = [];
    
    // Get posts from all users (this is not scalable for large apps)
    for (const userDoc of usersSnapshot.docs) {
      const userPosts = await getUserPosts(userDoc.id);
      allPosts.push(...userPosts);
    }
    
    // Sort by timestamp and limit
    return allPosts
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limitCount);
  } catch (error) {
    console.error('Error fetching all posts (fallback):', error);
    throw error;
  }
};

// Comments operations
export const deleteComment = async (commentUserId: string, postUserId: string, postId: string, commentId: string): Promise<void> => {
  try {
    // Delete comment from post's comments sub-collection
    const commentRef = doc(db, 'users', postUserId, 'posts', postId, 'comments', commentId);
    await deleteDoc(commentRef);
    
    // Update comments count in post
    const postRef = doc(db, 'users', postUserId, 'posts', postId);
    const postDoc = await getDoc(postRef);
    if (postDoc.exists()) {
      const currentCount = postDoc.data().commentsCount || 0;
      await updateDoc(postRef, {
        commentsCount: Math.max(0, currentCount - 1)
      });
    }
    
    // Also update in global posts collection if it exists
    try {
      const globalPostRef = doc(db, 'posts', postId);
      const globalPostDoc = await getDoc(globalPostRef);
      if (globalPostDoc.exists()) {
        const currentCount = globalPostDoc.data().commentsCount || 0;
        await updateDoc(globalPostRef, {
          commentsCount: Math.max(0, currentCount - 1)
        });
      }
    } catch (globalError) {
      console.warn('Could not update global post comment count:', globalError);
    }
    
    // Remove from cache
    cacheManager.removeCommentFromCache(postId, commentId);
  } catch (error) {
    console.error('Error deleting comment:', error);
    throw error;
  }
};

export const addComment = async (userId: string, postId: string, postUserId: string, content: string): Promise<Comment> => {
  try {
    // Get user data for username
    const userData = await getUserData(userId);
    if (!userData) {
      throw new Error('User data not found');
    }

    const username = `${userData.firstName} ${userData.lastName}`;
    
    // Add comment to post's comments sub-collection
    const commentsRef = collection(db, 'users', postUserId, 'posts', postId, 'comments');
    const newCommentData = {
      postId,
      userId,
      username,
      content,
      timestamp: serverTimestamp(),
    };
    
    const docRef = await addDoc(commentsRef, newCommentData);
    
    // Create the comment object to return
    const newComment: Comment = {
      id: docRef.id,
      postId,
      userId,
      username,
      content,
      timestamp: new Date(),
    };
    
    // Update comments count in post
    const postRef = doc(db, 'users', postUserId, 'posts', postId);
    const postDoc = await getDoc(postRef);
    if (postDoc.exists()) {
      const currentCount = postDoc.data().commentsCount || 0;
      await updateDoc(postRef, {
        commentsCount: currentCount + 1
      });
    }
    
    // Also update in global posts collection if it exists
    try {
      const globalPostRef = doc(db, 'posts', postId);
      const globalPostDoc = await getDoc(globalPostRef);
      if (globalPostDoc.exists()) {
        const currentCount = globalPostDoc.data().commentsCount || 0;
        await updateDoc(globalPostRef, {
          commentsCount: currentCount + 1
        });
      }
    } catch (globalError) {
      console.warn('Could not update global post comment count:', globalError);
    }
    
    // Note: Not adding to cache here since the React component handles local state updates
    // and will refresh cache when needed
    
    return newComment;
  } catch (error) {
    console.error('Error adding comment:', error);
    throw error;
  }
};

export const getPostComments = async (
  postUserId: string, 
  postId: string, 
  page: number = 1, 
  pageSize: number = 20,
  useCache: boolean = true
): Promise<{ comments: Comment[]; hasMore: boolean; currentPage: number }> => {
  try {
    // Check cache first
    if (useCache && page === 1) {
      const cached = cacheManager.getCachedComments(postId);
      if (cached) {
        return cached;
      }
    }

    const commentsRef = collection(db, 'users', postUserId, 'posts', postId, 'comments');
    
    // For pagination, we need to calculate the offset
    const startIndex = (page - 1) * pageSize;
    const q = query(
      commentsRef, 
      orderBy('timestamp', 'asc'),
      limit(pageSize + 1) // Get one extra to check if there are more
    );
    
    const querySnapshot = await getDocs(q);
    
    const comments: Comment[] = [];
    const docs = querySnapshot.docs;
    
    // Skip documents for pagination (simple approach - in production, use startAfter with document snapshots)
    const relevantDocs = docs.slice(startIndex, startIndex + pageSize);
    const hasMore = docs.length > startIndex + pageSize;
    
    relevantDocs.forEach((doc) => {
      const data = doc.data();
      comments.push({
        id: doc.id,
        postId: data.postId,
        userId: data.userId,
        username: data.username,
        content: data.content,
        timestamp: data.timestamp?.toDate() || new Date(),
      });
    });
    
    const result = { comments, hasMore, currentPage: page };
    
    // Cache the results (only cache first page for simplicity)
    if (useCache && page === 1) {
      cacheManager.setCachedComments(postId, comments, hasMore, page);
    }
    
    return result;
  } catch (error) {
    console.error('Error fetching comments:', error);
    throw error;
  }
};

// New function for getting initial comments with count check
export const getInitialPostComments = async (
  postUserId: string, 
  postId: string,
  useCache: boolean = true
): Promise<{ comments: Comment[]; hasMore: boolean; totalCount: number }> => {
  try {
    // Check cache first
    if (useCache) {
      const cached = cacheManager.getCachedComments(postId);
      if (cached) {
        return {
          comments: cached.comments,
          hasMore: cached.hasMore,
          totalCount: cached.comments.length
        };
      }
    }

    const commentsRef = collection(db, 'users', postUserId, 'posts', postId, 'comments');
    
    // Get all comments to determine total count
    const countQuery = query(commentsRef, orderBy('timestamp', 'asc'));
    const countSnapshot = await getDocs(countQuery);
    const totalCount = countSnapshot.size;
    
    // If less than or equal to 20 comments, return all
    if (totalCount <= 20) {
      const comments: Comment[] = [];
      countSnapshot.forEach((doc) => {
        const data = doc.data();
        comments.push({
          id: doc.id,
          postId: data.postId,
          userId: data.userId,
          username: data.username,
          content: data.content,
          timestamp: data.timestamp?.toDate() || new Date(),
        });
      });
      
      // Cache the results
      if (useCache) {
        cacheManager.setCachedComments(postId, comments, false, 1);
      }
      
      return { comments, hasMore: false, totalCount };
    }
    
    // If more than 20, return first 20 with lazy loading enabled
    const initialQuery = query(commentsRef, orderBy('timestamp', 'asc'), limit(20));
    const initialSnapshot = await getDocs(initialQuery);
    
    const comments: Comment[] = [];
    initialSnapshot.forEach((doc) => {
      const data = doc.data();
      comments.push({
        id: doc.id,
        postId: data.postId,
        userId: data.userId,
        username: data.username,
        content: data.content,
        timestamp: data.timestamp?.toDate() || new Date(),
      });
    });
    
    // Cache the results
    if (useCache) {
      cacheManager.setCachedComments(postId, comments, true, 1);
    }
    
    return { comments, hasMore: true, totalCount };
  } catch (error) {
    console.error('Error fetching initial comments:', error);
    throw error;
  }
};

// Like operations
export const togglePostLike = async (userId: string, postUserId: string, postId: string, isLiked: boolean): Promise<void> => {
  try {
    const postRef = doc(db, 'users', postUserId, 'posts', postId);
    const postDoc = await getDoc(postRef);
    
    if (postDoc.exists()) {
      const currentLikes = postDoc.data().likes || 0;
      const newLikes = isLiked ? currentLikes - 1 : currentLikes + 1;
      
      // Update in user's posts sub-collection
      await updateDoc(postRef, {
        likes: newLikes
      });
      
      // Also update in global posts collection if it exists
      try {
        const globalPostRef = doc(db, 'posts', postId);
        const globalPostDoc = await getDoc(globalPostRef);
        if (globalPostDoc.exists()) {
          await updateDoc(globalPostRef, {
            likes: newLikes
          });
        }
      } catch (globalError) {
        console.warn('Could not update global post likes:', globalError);
        // Continue - the like was still updated in the user's collection
      }
    }
  } catch (error) {
    console.error('Error toggling like:', error);
    throw error;
  }
};

// Helper function to calculate distance between two coordinates
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Radius of the Earth in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  const d = R * c; // Distance in kilometers
  return d;
}
