import { ThemedText } from '@/components/ThemedText';
import { ThemedView } from '@/components/ThemedView';
import { Colors } from '@/constants/Colors';
import { useAuth } from '@/contexts/AuthContext';
import { useColorScheme } from '@/hooks/useColorScheme';
import { cacheManager } from '@/utils/cacheManager';
import { addComment, Comment, createPost, deleteComment, getAllPosts, getInitialPostComments, getPostComments, Post, togglePostLike, ToiletInfo } from '@/utils/firebaseUtils';
import { formatLocationString, getCurrentLocation } from '@/utils/locationUtils';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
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
};

type PostFormData = {
  content: string;
  rating: number;
  selectedToilet: ToiletInfo | null;
};

const { width } = Dimensions.get('window');

export default function FlushFeedScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { user, userData } = useAuth();

  const [showPostForm, setShowPostForm] = useState(false);
  const [postForm, setPostForm] = useState<PostFormData>({
    content: '',
    rating: 5,
    selectedToilet: null,
  });
  const [showToiletSelector, setShowToiletSelector] = useState(false);
  const [isPosting, setIsPosting] = useState(false);
  const [isLoadingPosts, setIsLoadingPosts] = useState(true);
  const [likedPosts, setLikedPosts] = useState<Set<string>>(new Set());
  
  // Comments state
  const [showCommentsModal, setShowCommentsModal] = useState(false);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [isLoadingMoreComments, setIsLoadingMoreComments] = useState(false);
  const [hasMoreComments, setHasMoreComments] = useState(false);
  const [currentCommentsPage, setCurrentCommentsPage] = useState(1);
  const [totalCommentsCount, setTotalCommentsCount] = useState(0);
  const [newComment, setNewComment] = useState('');
  const [isAddingComment, setIsAddingComment] = useState(false);
  
  // Instagram-style modal animation
  const screenHeight = Dimensions.get('window').height;
  const modalHeight = screenHeight * 0.75; // 75% of screen height
  const translateY = React.useRef(new Animated.Value(modalHeight)).current;
  const overlayOpacity = React.useRef(new Animated.Value(0)).current;

  const [posts, setPosts] = useState<Post[]>([]);

  // Mock bathroom data - in real app, this would come from a bathrooms collection
  const availableToilets: Bathroom[] = [
    { 
      id: '1', 
      name: 'Central Park "Nature Calls" Station', 
      distance: '0.2 mi', 
      price: 0.00, 
      rating: 4.2, 
      type: 'free',
      latitude: 40.7829,
      longitude: -73.9654
    },
    { 
      id: '2', 
      name: 'Starbucks "Coffee In, Coffee Out"', 
      distance: '0.3 mi', 
      price: 0.25, 
      rating: 4.5, 
      type: 'lowCost',
      latitude: 40.7589,
      longitude: -73.9851
    },
    { 
      id: '3', 
      name: 'Plaza Hotel "VIP Evacuation Suite"', 
      distance: '0.5 mi', 
      price: 0.75, 
      rating: 4.8, 
      type: 'premium',
      latitude: 40.7614,
      longitude: -73.9776
    },
  ];

  // Load posts on component mount
  useEffect(() => {
    loadPosts();
  }, []);

  const loadPosts = async (useCache: boolean = true) => {
    try {
      setIsLoadingPosts(true);
      const fetchedPosts = await getAllPosts(50, useCache);
      setPosts(fetchedPosts);
    } catch (error) {
      console.error('Error loading posts:', error);
      Alert.alert('Error', 'Failed to load posts. Please try again.');
    } finally {
      setIsLoadingPosts(false);
    }
  };

  const handleLike = async (post: Post) => {
    if (!user) return;
    
    const isCurrentlyLiked = likedPosts.has(post.id);
    
    try {
      // Optimistically update UI
      const newLikedPosts = new Set(likedPosts);
      if (isCurrentlyLiked) {
        newLikedPosts.delete(post.id);
      } else {
        newLikedPosts.add(post.id);
      }
      setLikedPosts(newLikedPosts);
      
      // Update posts array
      setPosts(posts.map(p => 
        p.id === post.id 
          ? { ...p, likes: isCurrentlyLiked ? p.likes - 1 : p.likes + 1 }
          : p
      ));
      
      // Update in Firebase
      await togglePostLike(user.uid, post.userId, post.id, isCurrentlyLiked);
    } catch (error) {
      console.error('Error toggling like:', error);
      // Revert optimistic update on error
      const revertedLikedPosts = new Set(likedPosts);
      if (!isCurrentlyLiked) {
        revertedLikedPosts.delete(post.id);
      } else {
        revertedLikedPosts.add(post.id);
      }
      setLikedPosts(revertedLikedPosts);
      
      setPosts(posts.map(p => 
        p.id === post.id 
          ? { ...p, likes: isCurrentlyLiked ? p.likes + 1 : p.likes - 1 }
          : p
      ));
    }
  };

  const handlePost = async () => {
    if (!user || !userData) {
      Alert.alert('Error', 'Please log in to post.');
      return;
    }
    
    if (!postForm.content.trim()) {
      Alert.alert('Hold up! 🚨', 'You can\'t flush an empty thought! Share your bathroom wisdom! 💭');
      return;
    }
    
    try {
      setIsPosting(true);
      
      // Get current location
      const currentLocation = await getCurrentLocation();
      
      // Prepare post data
      const postData = {
        content: postForm.content,
        rating: postForm.rating,
        location: currentLocation || undefined,
        toiletInfo: postForm.selectedToilet || undefined,
      };
      
      // Create post in Firebase
      const newPostId = await createPost(user.uid, postData);
      
      // Create the new post object for immediate UI update
      const newPost: Post = {
        id: newPostId,
        userId: user.uid,
        username: `${userData.firstName} ${userData.lastName}`,
        content: postData.content,
        rating: postData.rating,
        location: postData.location,
        timestamp: new Date(),
        likes: 0,
        commentsCount: 0,
        toiletInfo: postData.toiletInfo,
      };
      
      // Add to cache and update local state
      cacheManager.addPostToCache(newPost);
      setPosts(prev => [newPost, ...prev]);
      
      // Reset form
      setPostForm({
        content: '',
        rating: 5,
        selectedToilet: null,
      });
      setShowPostForm(false);
      
      Alert.alert('🎉 FLUSHED TO SUCCESS!', 'Your bathroom wisdom has been shared with the world! 🌍✨');
    } catch (error) {
      console.error('Error creating post:', error);
      Alert.alert('Oops! 🚨', 'Failed to share your post. Please try again!');
    } finally {
      setIsPosting(false);
    }
  };
  
  const selectToilet = (toilet: Bathroom) => {
    const toiletInfo: ToiletInfo = {
      id: toilet.id,
      name: toilet.name,
      address: `${toilet.distance} away`,
      latitude: toilet.latitude,
      longitude: toilet.longitude,
    };
    
    setPostForm(prev => ({ ...prev, selectedToilet: toiletInfo }));
    setShowToiletSelector(false);
  };
  
  const formatTimestamp = (timestamp: Date): string => {
    const now = new Date();
    const diff = now.getTime() - timestamp.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    
    if (minutes < 1) return 'now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };
  
  const openCommentsModal = async (post: Post) => {
    setSelectedPost(post);
    setShowCommentsModal(true);
    
    // Animate modal in with a subtle bounce
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        tension: 100,
        friction: 8,
        restDisplacementThreshold: 0.01,
        restSpeedThreshold: 0.01,
      }),
      Animated.timing(overlayOpacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
    
    // Haptic feedback on open
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    await loadComments(post);
  };
  
  const loadComments = async (post: Post) => {
    if (!post) return;
    
    try {
      setIsLoadingComments(true);
      const result = await getInitialPostComments(post.userId, post.id);
      setComments(result.comments);
      setHasMoreComments(result.hasMore);
      setTotalCommentsCount(result.totalCount);
      setCurrentCommentsPage(1);
    } catch (error) {
      console.error('Error loading comments:', error);
      Alert.alert('Error', 'Failed to load comments. Please try again.');
    } finally {
      setIsLoadingComments(false);
    }
  };

  const loadMoreComments = async () => {
    if (!selectedPost || isLoadingMoreComments || !hasMoreComments) return;

    try {
      setIsLoadingMoreComments(true);
      const nextPage = currentCommentsPage + 1;
      const result = await getPostComments(selectedPost.userId, selectedPost.id, nextPage);
      
      setComments(prev => [...prev, ...result.comments]);
      setHasMoreComments(result.hasMore);
      setCurrentCommentsPage(nextPage);
    } catch (error) {
      console.error('Error loading more comments:', error);
      Alert.alert('Error', 'Failed to load more comments. Please try again.');
    } finally {
      setIsLoadingMoreComments(false);
    }
  };
  
  const handleAddComment = async () => {
    if (!user || !selectedPost || !newComment.trim()) {
      return;
    }
    
    try {
      setIsAddingComment(true);
      
      // Add comment to Firebase and get the new comment object
      const newCommentObj = await addComment(user.uid, selectedPost.id, selectedPost.userId, newComment.trim());
      
      // Update local comments list (check for duplicates)
      setComments(prev => {
        const exists = prev.some(comment => comment.id === newCommentObj.id);
        if (exists) {
          console.warn('Duplicate comment detected, not adding:', newCommentObj.id);
          return prev;
        }
        return [...prev, newCommentObj];
      });
      
      // Update total comments count
      setTotalCommentsCount(prev => prev + 1);
      
      // Update post comments count in local state
      setPosts(prev => prev.map(post => 
        post.id === selectedPost.id 
          ? { ...post, commentsCount: post.commentsCount + 1 }
          : post
      ));
      
      // Update cached post
      const updatedPost = { ...selectedPost, commentsCount: selectedPost.commentsCount + 1 };
      cacheManager.updatePostInCache(updatedPost);
      
      setNewComment('');
    } catch (error) {
      console.error('Error adding comment:', error);
      Alert.alert('Error', 'Failed to add comment. Please try again.');
    } finally {
      setIsAddingComment(false);
    }
  };
  
  const closeCommentsModal = () => {
    // Animate modal out
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: modalHeight,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setShowCommentsModal(false);
      setSelectedPost(null);
      setComments([]);
      setNewComment('');
      setHasMoreComments(false);
      setCurrentCommentsPage(1);
      setTotalCommentsCount(0);
      // Reset animation values
      translateY.setValue(modalHeight);
      overlayOpacity.setValue(0);
    });
  };
  
  // Pan gesture for pull-to-dismiss
  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, gestureState) => {
      return Math.abs(gestureState.dy) > 10;
    },
    onPanResponderMove: (_, gestureState) => {
      if (gestureState.dy > 0) {
        // Only allow downward movement
        translateY.setValue(gestureState.dy);
        // Adjust overlay opacity based on drag distance
        const opacity = Math.max(0, 1 - (gestureState.dy / modalHeight) * 2);
        overlayOpacity.setValue(opacity);
      }
    },
    onPanResponderRelease: (_, gestureState) => {
      const dismissThreshold = modalHeight * 0.25; // 25% threshold for dismissal
      const velocity = gestureState.vy;
      
      if (gestureState.dy > dismissThreshold || velocity > 500) {
        // Close modal if dragged down more than 25% or fast swipe down
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        closeCommentsModal();
      } else {
        // Snap back to original position with haptic feedback
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        Animated.parallel([
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: true,
            tension: 100,
            friction: 8,
          }),
          Animated.timing(overlayOpacity, {
            toValue: 1,
            duration: 200,
            useNativeDriver: true,
          }),
        ]).start();
      }
    },
  });
  
  const handleDeleteComment = async (comment: Comment) => {
    if (!user || !selectedPost || comment.userId !== user.uid) {
      return;
    }
    
    Alert.alert(
      'Delete Comment',
      'Are you sure you want to delete this comment?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // Remove from local state immediately
              setComments(prev => prev.filter(c => c.id !== comment.id));
              
              // Update total comments count
              setTotalCommentsCount(prev => Math.max(0, prev - 1));
              
              // Update post comments count
              setPosts(prev => prev.map(post => 
                post.id === selectedPost.id 
                  ? { ...post, commentsCount: Math.max(0, post.commentsCount - 1) }
                  : post
              ));
              
              // Delete from Firebase
              await deleteComment(comment.userId, selectedPost.userId, selectedPost.id, comment.id);
            } catch (error) {
              console.error('Error deleting comment:', error);
              Alert.alert('Error', 'Failed to delete comment. Please try again.');
              // Reload comments on error
              await loadComments(selectedPost);
            }
          }
        }
      ]
    );
  };

  const getRatingEmoji = (rating: number) => {
    switch (rating) {
      case 5: return '🤩';
      case 4: return '😊';
      case 3: return '😐';
      case 2: return '😬';
      case 1: return '🤮';
      default: return '🤔';
    }
  };

  const getRatingColor = (rating: number) => {
    if (rating >= 4) return colors.success;
    if (rating >= 3) return colors.warning;
    return colors.danger;
  };

  return (
    <ThemedView style={styles.container}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={[styles.header, { backgroundColor: colors.primary }]}>
          <ThemedText style={styles.headerTitle} lightColor="#fff" darkColor="#fff">
            💩 FLUSH FEED 💬
          </ThemedText>
          <ThemedText style={styles.headerSubtitle} lightColor="#fff" darkColor="#fff">
            Where bathroom experiences get real
          </ThemedText>
        </View>

        {/* Create Post Button */}
        <View style={styles.createPostSection}>
          <TouchableOpacity 
            style={[styles.createPostButton, { backgroundColor: colors.accent }]}
            onPress={() => setShowPostForm(!showPostForm)}
          >
            <ThemedText style={styles.createPostIcon} lightColor="#fff" darkColor="#fff">
              {showPostForm ? '❌' : '📝'}
            </ThemedText>
            <ThemedText style={styles.createPostText} lightColor="#fff" darkColor="#fff">
              {showPostForm ? 'CANCEL POST' : 'SHARE YOUR EXPERIENCE'}
            </ThemedText>
          </TouchableOpacity>
        </View>

        {/* Post Form */}
        {showPostForm && (
          <View style={[styles.postForm, { backgroundColor: colors.cardBackground, borderColor: colors.borderColor }]}>
            <ThemedText style={styles.postFormTitle}>
              🚽 How was your bathroom adventure?
            </ThemedText>
            
            {/* Toilet Selection */}
            <TouchableOpacity 
              style={[styles.toiletSelector, { backgroundColor: colors.inputBackground, borderColor: colors.borderColor }]}
              onPress={() => setShowToiletSelector(true)}
            >
              <ThemedText style={styles.toiletSelectorLabel}>🚽 Toilet Location:</ThemedText>
              <ThemedText style={styles.toiletSelectorValue}>
                {postForm.selectedToilet ? postForm.selectedToilet.name : 'Select a toilet (optional)'}
              </ThemedText>
            </TouchableOpacity>
            
            {/* Rating Selection */}
            <View style={styles.ratingContainer}>
              <ThemedText style={styles.ratingLabel}>⭐ Your Experience:</ThemedText>
              <View style={styles.ratingButtons}>
                {[1, 2, 3, 4, 5].map((rating) => (
                  <TouchableOpacity
                    key={rating}
                    style={[
                      styles.ratingButton,
                      { 
                        backgroundColor: postForm.rating === rating ? colors.primary : colors.inputBackground,
                        borderColor: colors.borderColor 
                      }
                    ]}
                    onPress={() => setPostForm(prev => ({ ...prev, rating }))}
                  >
                    <ThemedText 
                      style={[
                        styles.ratingButtonText,
                        { color: postForm.rating === rating ? '#fff' : colors.text }
                      ]}
                    >
                      {rating} {getRatingEmoji(rating)}
                    </ThemedText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            
            <TextInput
              style={[styles.postInput, { backgroundColor: colors.inputBackground, borderColor: colors.borderColor, color: colors.text }]}
              placeholder="Spill the tea... or should we say, flush the details! ☕💩"
              placeholderTextColor={colorScheme === 'dark' ? '#888' : '#666'}
              value={postForm.content}
              onChangeText={(text) => setPostForm(prev => ({ ...prev, content: text }))}
              multiline
              numberOfLines={4}
            />
            <TouchableOpacity 
              style={[
                styles.postSubmitButton, 
                { 
                  backgroundColor: isPosting ? colors.borderColor : colors.primary,
                  opacity: isPosting ? 0.7 : 1
                }
              ]}
              onPress={handlePost}
              disabled={isPosting}
            >
              {isPosting ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <ThemedText style={styles.postSubmitText} lightColor="#fff" darkColor="#fff">
                  FLUSH IT OUT! 🚽💨
                </ThemedText>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* Posts Feed */}
        <View style={styles.feedSection}>
          <ThemedText style={styles.feedTitle}>
            🔥 LATEST BATHROOM TEA 🔥
          </ThemedText>
          
          {isLoadingPosts ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <ThemedText style={styles.loadingText}>Loading bathroom wisdom...</ThemedText>
            </View>
          ) : posts.length === 0 ? (
            <View style={styles.emptyContainer}>
              <ThemedText style={styles.emptyText}>🚽 No posts yet!</ThemedText>
              <ThemedText style={styles.emptySubtext}>Be the first to share your bathroom experience!</ThemedText>
            </View>
          ) : (
            posts.map((post) => (
            <View 
              key={post.id}
              style={[styles.postCard, { backgroundColor: colors.cardBackground, borderColor: colors.borderColor }]}
            >
              {/* Post Header */}
              <View style={styles.postHeader}>
                <View style={styles.userInfo}>
                  <ThemedText style={styles.username}>{post.username}</ThemedText>
                  <ThemedText style={styles.timestamp}>{formatTimestamp(post.timestamp)}</ThemedText>
                </View>
                {post.rating && (
                  <View style={[styles.ratingBadge, { backgroundColor: getRatingColor(post.rating) }]}>
                    <ThemedText style={styles.ratingText} lightColor="#fff" darkColor="#fff">
                      {getRatingEmoji(post.rating)} {post.rating}/5
                    </ThemedText>
                  </View>
                )}
              </View>

              {/* Post Content */}
              <ThemedText style={styles.postContent}>
                {post.content}
              </ThemedText>

              {/* Toilet Info */}
              {post.toiletInfo && (
                <View style={styles.toiletInfoContainer}>
                  <ThemedText style={styles.toiletInfoIcon}>🚽</ThemedText>
                  <ThemedText style={styles.toiletInfoText}>{post.toiletInfo.name}</ThemedText>
                </View>
              )}
              
              {/* Location */}
              {post.location && (
                <View style={styles.locationContainer}>
                  <ThemedText style={styles.locationIcon}>📍</ThemedText>
                  <ThemedText style={styles.locationText}>{formatLocationString(post.location)}</ThemedText>
                </View>
              )}

              {/* Post Actions */}
              <View style={styles.postActions}>
                <TouchableOpacity 
                  style={styles.actionButton}
                  onPress={() => handleLike(post)}
                >
                  <ThemedText style={[styles.actionIcon, { color: likedPosts.has(post.id) ? colors.danger : colors.icon }]}>
                    {likedPosts.has(post.id) ? '❤️' : '🤍'}
                  </ThemedText>
                  <ThemedText style={styles.actionCount}>{post.likes}</ThemedText>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={styles.actionButton}
                  onPress={() => openCommentsModal(post)}
                >
                  <ThemedText style={styles.actionIcon}>💬</ThemedText>
                  <ThemedText style={styles.actionCount}>{post.commentsCount}</ThemedText>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={styles.actionButton}
                  onPress={() => Alert.alert('📤 Share', 'Sharing this bathroom wisdom! 🧠✨')}
                >
                  <ThemedText style={styles.actionIcon}>📤</ThemedText>
                  <ThemedText style={styles.actionCount}>Share</ThemedText>
                </TouchableOpacity>
              </View>
            </View>
            ))
          )}
        </View>
      </ScrollView>
      
      {/* Instagram-Style Comments Modal */}
      <Modal
        visible={showCommentsModal}
        transparent={true}
        animationType="none"
        onRequestClose={closeCommentsModal}
      >
        <View style={styles.modalOverlay}>
          {/* Black Overlay Background */}
          <Animated.View 
            style={[
              styles.overlayBackground, 
              { opacity: overlayOpacity }
            ]}
          >
            <TouchableOpacity 
              style={styles.overlayTouchable}
              activeOpacity={1}
              onPress={closeCommentsModal}
            />
          </Animated.View>
          
          {/* Comments Bottom Sheet */}
          <Animated.View
            style={[
              styles.commentsSheet,
              {
                backgroundColor: colors.background,
                transform: [{ translateY: translateY }]
              }
            ]}
            {...panResponder.panHandlers}
          >
            {/* Drag Handle */}
            <View style={styles.dragHandle}>
              <View style={[styles.dragHandleBar, { backgroundColor: colors.borderColor }]} />
            </View>
            
            {/* Comments Header */}
            <View style={[styles.commentsHeader, { borderBottomColor: colors.borderColor }]}>
              <ThemedText style={styles.commentsTitle}>
                Comments {totalCommentsCount > 0 && `(${totalCommentsCount})`}
              </ThemedText>
            </View>
            
            
            {/* Comments List */}
            <View style={styles.commentsContainer}>
              {isLoadingComments ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color={colors.primary} />
                  <ThemedText style={styles.loadingText}>Loading comments...</ThemedText>
                </View>
              ) : comments.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <ThemedText style={styles.emptyText}>💬 No comments yet!</ThemedText>
                  <ThemedText style={styles.emptySubtext}>Be the first to share your thoughts!</ThemedText>
                </View>
              ) : (
                <FlatList
                  data={comments}
                  keyExtractor={(item, index) => `${item.id}-${index}`}
                  renderItem={({ item }) => (
                    <View style={[styles.commentItem, { backgroundColor: colors.cardBackground, borderColor: colors.borderColor }]}>
                      <View style={styles.commentHeader}>
                        <View style={styles.commentUserInfo}>
                          <ThemedText style={styles.commentUsername}>{item.username}</ThemedText>
                          <ThemedText style={styles.commentTimestamp}>{formatTimestamp(item.timestamp)}</ThemedText>
                        </View>
                        {user && item.userId === user.uid && (
                          <TouchableOpacity
                            style={styles.deleteCommentButton}
                            onPress={() => handleDeleteComment(item)}
                          >
                            <ThemedText style={styles.deleteCommentText}>✕</ThemedText>
                          </TouchableOpacity>
                        )}
                      </View>
                      <ThemedText style={styles.commentContent}>{item.content}</ThemedText>
                    </View>
                  )}
                  ListFooterComponent={() => (
                    hasMoreComments ? (
                      <TouchableOpacity
                        style={[styles.loadMoreButton, { backgroundColor: colors.inputBackground, borderColor: colors.borderColor }]}
                        onPress={loadMoreComments}
                        disabled={isLoadingMoreComments}
                      >
                        {isLoadingMoreComments ? (
                          <ActivityIndicator color={colors.primary} size="small" />
                        ) : (
                          <ThemedText style={styles.loadMoreText}>
                            Load More Comments ({totalCommentsCount - comments.length} remaining)
                          </ThemedText>
                        )}
                      </TouchableOpacity>
                    ) : null
                  )}
                  contentContainerStyle={styles.commentsList}
                  showsVerticalScrollIndicator={false}
                />
              )}
            </View>
            
            {/* Add Comment Input */}
            <KeyboardAvoidingView 
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
              style={styles.keyboardAvoidingView}
            >
              <View style={[styles.addCommentContainer, { backgroundColor: colors.background, borderTopColor: colors.borderColor }]}>
                <View style={styles.addCommentInputContainer}>
                  <TextInput
                    style={[
                      styles.addCommentInput, 
                      { 
                        backgroundColor: colors.inputBackground, 
                        borderColor: colors.borderColor, 
                        color: colors.text 
                      }
                    ]}
                    placeholder="Add a comment..."
                    placeholderTextColor={colorScheme === 'dark' ? '#888' : '#666'}
                    value={newComment}
                    onChangeText={setNewComment}
                    multiline
                    maxLength={500}
                  />
                  <TouchableOpacity
                    style={[
                      styles.addCommentButton,
                      {
                        backgroundColor: newComment.trim() && !isAddingComment ? colors.primary : colors.borderColor,
                        opacity: newComment.trim() && !isAddingComment ? 1 : 0.5
                      }
                    ]}
                    onPress={handleAddComment}
                    disabled={!newComment.trim() || isAddingComment}
                  >
                    {isAddingComment ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <ThemedText style={styles.addCommentButtonText} lightColor="#fff" darkColor="#fff">
                        💬
                      </ThemedText>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </KeyboardAvoidingView>
          </Animated.View>
        </View>
      </Modal>
      
      {/* Toilet Selector Modal */}
      <Modal
        visible={showToiletSelector}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowToiletSelector(false)}
      >
        <ThemedView style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.borderColor }]}>
            <ThemedText style={styles.modalTitle}>🚽 Select Toilet Location</ThemedText>
            <TouchableOpacity 
              style={styles.modalCloseButton}
              onPress={() => setShowToiletSelector(false)}
            >
              <ThemedText style={styles.modalCloseText}>✕</ThemedText>
            </TouchableOpacity>
          </View>
          
          <FlatList
            data={availableToilets}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <TouchableOpacity 
                style={[styles.toiletOption, { backgroundColor: colors.cardBackground, borderColor: colors.borderColor }]}
                onPress={() => selectToilet(item)}
              >
                <View style={styles.toiletOptionInfo}>
                  <ThemedText style={styles.toiletOptionName}>{item.name}</ThemedText>
                  <ThemedText style={styles.toiletOptionDetails}>
                    {item.distance} • ${item.price.toFixed(2)} • ⭐ {item.rating}
                  </ThemedText>
                </View>
                <View style={[styles.toiletTypeBadge, { backgroundColor: getBathroomTypeColor(item.type) }]}>
                  <ThemedText style={styles.toiletTypeText} lightColor="#fff" darkColor="#fff">
                    {item.type.toUpperCase()}
                  </ThemedText>
                </View>
              </TouchableOpacity>
            )}
            contentContainerStyle={styles.toiletList}
          />
        </ThemedView>
      </Modal>
    </ThemedView>
  );
  
  function getBathroomTypeColor(type: string) {
    switch (type) {
      case 'free': return colors.success || '#10b981';
      case 'lowCost': return colors.warning || '#f59e0b';
      case 'premium': return colors.premium || '#ec4899';
      default: return colors.primary;
    }
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingHorizontal: 20,
    paddingBottom: 20,
    borderBottomWidth: 3,
    borderBottomColor: 'black',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 24,
    paddingTop: 10,
    fontWeight: 'bold',
    letterSpacing: 2,
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: 12,
    marginTop: 5,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  createPostSection: {
    padding: 15,

  },
  createPostButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 15,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#000',
  },
  createPostIcon: {
    fontSize: 20,
    marginRight: 10,
  },
  createPostText: {
    fontSize: 14,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  postForm: {
    margin: 15,
    padding: 20,
    borderRadius: 12,
    borderWidth: 2,
  },
  postFormTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 15,
    textAlign: 'center',
  },
  postInput: {
    borderWidth: 2,
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    textAlignVertical: 'top',
    marginBottom: 15,
    minHeight: 100,
  },
  postSubmitButton: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#000',
    alignItems: 'center',
  },
  postSubmitText: {
    fontSize: 14,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  feedSection: {
    paddingHorizontal: 15,
    paddingBottom: 100,
  },
  feedTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 1,
    textAlign: 'center',
    marginBottom: 20,
  },
  postCard: {
    borderRadius: 12,
    borderWidth: 2,
    padding: 15,
    marginBottom: 15,
  },
  postHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  userInfo: {
    flex: 1,
  },
  username: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  timestamp: {
    fontSize: 11,
    opacity: 0.7,
  },
  ratingBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#000',
  },
  ratingText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  postContent: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  locationIcon: {
    fontSize: 12,
    marginRight: 5,
  },
  locationText: {
    fontSize: 12,
    fontStyle: 'italic',
    opacity: 0.8,
  },
  postActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.1)',
    paddingTop: 10,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 5,
  },
  actionIcon: {
    fontSize: 16,
    marginRight: 5,
  },
  actionCount: {
    fontSize: 12,
    fontWeight: '600',
  },
  toiletSelector: {
    borderWidth: 2,
    borderRadius: 8,
    padding: 12,
    marginBottom: 15,
  },
  toiletSelectorLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  toiletSelectorValue: {
    fontSize: 14,
    opacity: 0.8,
  },
  ratingContainer: {
    marginBottom: 15,
  },
  ratingLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  ratingButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  ratingButton: {
    flex: 1,
    marginHorizontal: 2,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
  },
  ratingButtonText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  toiletInfoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  toiletInfoIcon: {
    fontSize: 12,
    marginRight: 5,
  },
  toiletInfoText: {
    fontSize: 12,
    fontWeight: '600',
    opacity: 0.9,
  },
  loadingContainer: {
    alignItems: 'center',
    padding: 40,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    opacity: 0.7,
  },
  emptyContainer: {
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    opacity: 0.7,
    textAlign: 'center',
  },
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  modalCloseButton: {
    padding: 5,
  },
  modalCloseText: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  toiletList: {
    padding: 15,
  },
  toiletOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    marginBottom: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  toiletOptionInfo: {
    flex: 1,
  },
  toiletOptionName: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  toiletOptionDetails: {
    fontSize: 12,
    opacity: 0.7,
  },
  toiletTypeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  toiletTypeText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  // Instagram-Style Comments Modal Styles
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  overlayBackground: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  overlayTouchable: {
    flex: 1,
  },
  commentsSheet: {
    height: '75%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: -2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  dragHandle: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  dragHandleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    opacity: 0.3,
  },
  commentsHeader: {
    paddingHorizontal: 20,
    paddingBottom: 15,
    borderBottomWidth: 1,
  },
  commentsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  keyboardAvoidingView: {
    flex: 0,
  },
  commentsContainer: {
    flex: 1,
    paddingHorizontal: 15,
    paddingTop: 15,
  },
  commentsList: {
    paddingBottom: 20,
  },
  commentItem: {
    padding: 12,
    marginBottom: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  commentUserInfo: {
    flex: 1,
  },
  deleteCommentButton: {
    padding: 4,
    marginLeft: 8,
  },
  deleteCommentText: {
    fontSize: 12,
    opacity: 0.6,
  },
  commentUsername: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  commentTimestamp: {
    fontSize: 10,
    opacity: 0.6,
  },
  commentContent: {
    fontSize: 13,
    lineHeight: 18,
  },
  addCommentContainer: {
    borderTopWidth: 1,
    padding: 15,
    paddingBottom: 30,
  },
  addCommentInputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  addCommentInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 10,
    marginRight: 10,
    fontSize: 14,
    maxHeight: 100,
  },
  addCommentButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addCommentButtonText: {
    fontSize: 16,
  },
  loadMoreButton: {
    padding: 12,
    marginTop: 10,
    marginHorizontal: 15,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  loadMoreText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
