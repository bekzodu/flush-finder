import { Comment, Post } from './firebaseUtils';

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  lastAccessed: number;
}

interface PostCache {
  posts: Post[];
  lastFetch: number;
  hasMore: boolean;
}

interface CommentCache {
  comments: Comment[];
  lastFetch: number;
  hasMore: boolean;
  currentPage: number;
}

class CacheManager {
  private postCache: CacheEntry<PostCache> | null = null;
  private commentCaches: Map<string, CacheEntry<CommentCache>> = new Map();
  private readonly CACHE_DURATION = 5 * 60 * 1000; // 5 minutes
  private readonly MAX_COMMENT_CACHES = 10; // Keep max 10 comment caches
  private readonly CLEANUP_INTERVAL = 2 * 60 * 1000; // Cleanup every 2 minutes

  constructor() {
    // Start periodic cleanup
    setInterval(() => this.cleanup(), this.CLEANUP_INTERVAL);
  }

  // Post caching methods
  setCachedPosts(posts: Post[], hasMore: boolean = true): void {
    this.postCache = {
      data: {
        posts,
        lastFetch: Date.now(),
        hasMore
      },
      timestamp: Date.now(),
      lastAccessed: Date.now()
    };
  }

  getCachedPosts(): Post[] | null {
    if (!this.postCache) return null;
    
    const now = Date.now();
    if (now - this.postCache.timestamp > this.CACHE_DURATION) {
      this.postCache = null;
      return null;
    }

    this.postCache.lastAccessed = now;
    return this.postCache.data.posts;
  }

  updatePostInCache(updatedPost: Post): void {
    if (!this.postCache) return;

    const posts = this.postCache.data.posts.map(post => 
      post.id === updatedPost.id ? updatedPost : post
    );
    
    this.postCache.data.posts = posts;
    this.postCache.lastAccessed = Date.now();
  }

  addPostToCache(newPost: Post): void {
    if (!this.postCache) return;

    this.postCache.data.posts.unshift(newPost);
    this.postCache.lastAccessed = Date.now();
  }

  // Comment caching methods
  setCachedComments(postId: string, comments: Comment[], hasMore: boolean = true, currentPage: number = 1): void {
    // If we're at max capacity, remove the oldest cache
    if (this.commentCaches.size >= this.MAX_COMMENT_CACHES) {
      const oldestKey = this.getOldestCommentCacheKey();
      if (oldestKey) {
        this.commentCaches.delete(oldestKey);
      }
    }

    this.commentCaches.set(postId, {
      data: {
        comments,
        lastFetch: Date.now(),
        hasMore,
        currentPage
      },
      timestamp: Date.now(),
      lastAccessed: Date.now()
    });
  }

  getCachedComments(postId: string): { comments: Comment[]; hasMore: boolean; currentPage: number } | null {
    const cache = this.commentCaches.get(postId);
    if (!cache) return null;

    const now = Date.now();
    if (now - cache.timestamp > this.CACHE_DURATION) {
      this.commentCaches.delete(postId);
      return null;
    }

    cache.lastAccessed = now;
    return {
      comments: cache.data.comments,
      hasMore: cache.data.hasMore,
      currentPage: cache.data.currentPage
    };
  }

  appendCommentsToCache(postId: string, newComments: Comment[], hasMore: boolean, newPage: number): void {
    const cache = this.commentCaches.get(postId);
    if (!cache) return;

    cache.data.comments.push(...newComments);
    cache.data.hasMore = hasMore;
    cache.data.currentPage = newPage;
    cache.lastAccessed = Date.now();
  }

  addCommentToCache(postId: string, newComment: Comment): void {
    const cache = this.commentCaches.get(postId);
    if (!cache) return;

    cache.data.comments.push(newComment);
    cache.lastAccessed = Date.now();
  }

  removeCommentFromCache(postId: string, commentId: string): void {
    const cache = this.commentCaches.get(postId);
    if (!cache) return;

    cache.data.comments = cache.data.comments.filter(comment => comment.id !== commentId);
    cache.lastAccessed = Date.now();
  }

  // Utility methods
  private getOldestCommentCacheKey(): string | null {
    let oldestKey: string | null = null;
    let oldestTime = Date.now();

    for (const [key, cache] of this.commentCaches.entries()) {
      if (cache.lastAccessed < oldestTime) {
        oldestTime = cache.lastAccessed;
        oldestKey = key;
      }
    }

    return oldestKey;
  }

  private cleanup(): void {
    const now = Date.now();

    // Clean up expired post cache
    if (this.postCache && now - this.postCache.timestamp > this.CACHE_DURATION) {
      this.postCache = null;
    }

    // Clean up expired comment caches
    for (const [postId, cache] of this.commentCaches.entries()) {
      if (now - cache.timestamp > this.CACHE_DURATION) {
        this.commentCaches.delete(postId);
      }
    }
  }

  // Clear all caches (useful for logout or manual refresh)
  clearAllCaches(): void {
    this.postCache = null;
    this.commentCaches.clear();
  }

  // Get cache stats for debugging
  getCacheStats(): { 
    postsCached: boolean; 
    commentCacheCount: number; 
    totalCachedComments: number;
  } {
    const totalCachedComments = Array.from(this.commentCaches.values())
      .reduce((total, cache) => total + cache.data.comments.length, 0);

    return {
      postsCached: this.postCache !== null,
      commentCacheCount: this.commentCaches.size,
      totalCachedComments
    };
  }
}

// Export singleton instance
export const cacheManager = new CacheManager();
