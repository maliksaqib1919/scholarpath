"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowBigUp,
  Clock,
  Flame,
  Globe,
  Loader2,
  MessageSquare,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { isAdminEmail } from "@/lib/auth/admin";
import { createClient } from "@/lib/supabase/client";
import {
  COMMUNITY_CATEGORIES,
  createCommunityPost,
  createPostComment,
  deleteCommunityPost,
  deletePostComment,
  fetchPostComments,
  toggleCommunityUpvote,
} from "@/lib/supabase/community";
import type {
  CommunityCategory,
  CommunityComment,
  CommunityPost,
} from "@/lib/types";

interface CommunityClientProps {
  initialPosts: CommunityPost[];
  migrationPending: boolean;
  initialError: string | null;
  currentUserId: string;
  currentAccountId?: string | null;
  currentUsername?: string | null;
  currentUserEmail: string | null;
  authorName: string;
  authorBadge: string;
}

const CATEGORY_STYLES: Record<CommunityCategory, string> = {
  "Admit / Result":
    "border-emerald-200 bg-emerald-50 text-emerald-700",
  "Scholarship Tips":
    "border-indigo-200 bg-indigo-50 text-indigo-700",
  "SOP & CV Review":
    "border-purple-200 bg-purple-50 text-purple-700",
  "Exam Prep":
    "border-amber-200 bg-amber-50 text-amber-800",
  "Visa & Finance":
    "border-sky-200 bg-sky-50 text-sky-700",
  Doubts: "border-slate-200 bg-slate-100 text-slate-700",
};

function formatTimeAgo(dateIso: string): string {
  const diffMs = Date.now() - new Date(dateIso).getTime();
  const minutes = Math.max(1, Math.floor(diffMs / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function CommunityClient({
  initialPosts,
  migrationPending,
  initialError,
  currentUserId,
  currentAccountId = null,
  currentUsername = null,
  currentUserEmail,
  authorName,
  authorBadge,
}: CommunityClientProps) {
  const supabase = useMemo(() => createClient(), []);
  const userIsAdmin = isAdminEmail(currentUserEmail);

  const [posts, setPosts] = useState<CommunityPost[]>(initialPosts);
  const [selectedCategory, setSelectedCategory] = useState<
    "All" | CommunityCategory
  >("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"latest" | "upvoted">("latest");
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: "error" | "info";
    text: string;
  } | null>(initialError ? { type: "error", text: initialError } : null);

  // Create Post modal state
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [postTitle, setPostTitle] = useState("");
  const [postCategory, setPostCategory] =
    useState<CommunityCategory>("Scholarship Tips");
  const [postCountryTag, setPostCountryTag] = useState("");
  const [postContent, setPostContent] = useState("");
  const [isCreatingPost, setIsCreatingPost] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);

  // Delete confirmation state
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<string | null>(
    null
  );
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);

  // Detail Drawer & Comments state
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [isPostingComment, setIsPostingComment] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(
    null
  );

  const activePost = useMemo(
    () => posts.find((p) => p.id === activePostId) ?? null,
    [posts, activePostId]
  );

  const filteredPosts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = posts.filter((post) => {
      if (selectedCategory !== "All" && post.category !== selectedCategory) {
        return false;
      }
      if (!query) return true;
      return (
        post.title.toLowerCase().includes(query) ||
        post.content.toLowerCase().includes(query) ||
        post.author_name.toLowerCase().includes(query) ||
        (post.country_tag?.toLowerCase().includes(query) ?? false)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "upvoted") {
        if (b.upvotes_count !== a.upvotes_count) {
          return b.upvotes_count - a.upvotes_count;
        }
      }
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });
  }, [posts, selectedCategory, searchQuery, sortBy]);

  const canDeletePost = useCallback(
    (post: CommunityPost) =>
      userIsAdmin ||
      (post.user_id !== null && post.user_id === currentUserId) ||
      (Boolean(currentAccountId) &&
        post.user_account_id === currentAccountId) ||
      (Boolean(currentUsername) && post.author_username === currentUsername),
    [userIsAdmin, currentUserId, currentAccountId, currentUsername]
  );

  const canDeleteComment = useCallback(
    (comment: CommunityComment) =>
      userIsAdmin ||
      (comment.user_id !== null && comment.user_id === currentUserId) ||
      (Boolean(currentAccountId) &&
        comment.user_account_id === currentAccountId) ||
      (Boolean(currentUsername) &&
        comment.author_username === currentUsername),
    [userIsAdmin, currentUserId, currentAccountId, currentUsername]
  );

  // Load comments & subscribe to real-time updates when a post drawer is open
  useEffect(() => {
    if (!activePostId) {
      setComments([]);
      return;
    }

    let cancelled = false;
    setLoadingComments(true);

    fetchPostComments(supabase, activePostId, migrationPending).then(
      ({ comments: loaded, error }) => {
        if (cancelled) return;
        setLoadingComments(false);
        if (error) {
          setFeedbackBanner({ type: "error", text: error });
          return;
        }
        setComments(loaded);
      }
    );

    if (migrationPending) {
      return () => {
        cancelled = true;
      };
    }

    const channel = supabase
      .channel(`community-comments-${activePostId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "community_comments",
          filter: `post_id=eq.${activePostId}`,
        },
        (payload) => {
          const r = payload.new as Record<string, unknown>;
          const newComment: CommunityComment = {
            id: String(r.id),
            post_id: String(r.post_id),
            user_id: r.user_id ? String(r.user_id) : null,
            user_account_id: r.user_account_id
              ? String(r.user_account_id)
              : null,
            author_name: String(r.author_name ?? "Student"),
            author_username: r.author_username
              ? String(r.author_username)
              : null,
            content: String(r.content ?? ""),
            created_at: String(r.created_at ?? new Date().toISOString()),
          };
          setComments((prev) => {
            if (prev.some((c) => c.id === newComment.id)) return prev;
            return [...prev, newComment];
          });
          setPosts((prev) =>
            prev.map((p) =>
              p.id === activePostId && newComment.user_id !== currentUserId
                ? { ...p, comments_count: p.comments_count + 1 }
                : p
            )
          );
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "community_comments",
          filter: `post_id=eq.${activePostId}`,
        },
        (payload) => {
          const oldRecord = payload.old as Record<string, unknown>;
          const deletedId = oldRecord?.id ? String(oldRecord.id) : null;
          if (!deletedId) return;
          setComments((prev) => prev.filter((c) => c.id !== deletedId));
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [activePostId, migrationPending, supabase, currentUserId]);

  const handleToggleUpvote = async (post: CommunityPost) => {
    const nextUpvoted = !post.user_has_upvoted;
    const delta = nextUpvoted ? 1 : -1;

    // Instant optimistic UI update
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? {
              ...p,
              user_has_upvoted: nextUpvoted,
              upvotes_count: Math.max(0, p.upvotes_count + delta),
            }
          : p
      )
    );

    if (migrationPending) {
      setFeedbackBanner({
        type: "info",
        text: "Preview mode: run supabase/migrations/005_community.sql in Supabase SQL Editor to persist upvotes.",
      });
      return;
    }

    const { error } = await toggleCommunityUpvote(
      supabase,
      post.id,
      currentUserId,
      post.user_has_upvoted,
      currentAccountId
    );

    if (error) {
      // Revert optimistic state
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id
            ? {
                ...p,
                user_has_upvoted: post.user_has_upvoted,
                upvotes_count: post.upvotes_count,
              }
            : p
        )
      );
      setFeedbackBanner({ type: "error", text: error });
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = postTitle.trim();
    const trimmedContent = postContent.trim();
    if (!trimmedTitle || !trimmedContent) {
      setComposerError("Please enter both a title and a description.");
      return;
    }

    if (migrationPending) {
      setComposerError(
        "Database table not ready yet. Please run supabase/migrations/005_community.sql in Supabase SQL Editor first."
      );
      return;
    }

    setIsCreatingPost(true);
    setComposerError(null);

    const { post, error } = await createCommunityPost(supabase, {
      userId: currentUserId,
      userAccountId: currentAccountId,
      authorName,
      authorUsername: currentUsername,
      authorBadge,
      title: trimmedTitle,
      content: trimmedContent,
      category: postCategory,
      countryTag: postCountryTag.trim() || null,
    });

    setIsCreatingPost(false);

    if (error || !post) {
      setComposerError(error ?? "Could not publish post.");
      return;
    }

    setPosts((prev) => [post, ...prev]);
    setPostTitle("");
    setPostCountryTag("");
    setPostContent("");
    setIsComposerOpen(false);
    setFeedbackBanner(null);
  };

  const handleDeletePost = async (postId: string) => {
    if (migrationPending) return;
    setDeletingPostId(postId);
    const { error } = await deleteCommunityPost(supabase, postId);
    setDeletingPostId(null);
    setConfirmDeletePostId(null);

    if (error) {
      setFeedbackBanner({ type: "error", text: error });
      return;
    }

    setPosts((prev) => prev.filter((p) => p.id !== postId));
    if (activePostId === postId) {
      setActivePostId(null);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePost) return;
    const trimmed = commentText.trim();
    if (!trimmed) return;

    if (migrationPending) {
      setFeedbackBanner({
        type: "info",
        text: "Run supabase/migrations/005_community.sql in Supabase SQL Editor to post replies.",
      });
      return;
    }

    setIsPostingComment(true);
    const { comment, error } = await createPostComment(supabase, {
      postId: activePost.id,
      userId: currentUserId,
      userAccountId: currentAccountId,
      authorName,
      authorUsername: currentUsername,
      content: trimmed,
    });
    setIsPostingComment(false);

    if (error || !comment) {
      setFeedbackBanner({
        type: "error",
        text: error ?? "Could not post comment.",
      });
      return;
    }

    setComments((prev) =>
      prev.some((c) => c.id === comment.id) ? prev : [...prev, comment]
    );
    setPosts((prev) =>
      prev.map((p) =>
        p.id === activePost.id
          ? { ...p, comments_count: p.comments_count + 1 }
          : p
      )
    );
    setCommentText("");
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!activePost || migrationPending) return;
    setDeletingCommentId(commentId);
    const { error } = await deletePostComment(supabase, commentId);
    setDeletingCommentId(null);

    if (error) {
      setFeedbackBanner({ type: "error", text: error });
      return;
    }

    setComments((prev) => prev.filter((c) => c.id !== commentId));
    setPosts((prev) =>
      prev.map((p) =>
        p.id === activePost.id
          ? { ...p, comments_count: Math.max(0, p.comments_count - 1) }
          : p
      )
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" />
              Peer Mentorship &amp; Real Admits
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              ScholarPath Community
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Share your admits, scholarship experiences, exam prep strategies,
              SOP/CV reviews, and ask doubts from fellow Indian applicants.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setComposerError(null);
              setIsComposerOpen(true);
            }}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Create Post
          </button>
        </div>

        {migrationPending && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 sm:text-sm">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <span className="font-semibold">Starter preview active:</span>{" "}
              Run{" "}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
                supabase/migrations/005_community.sql
              </code>{" "}
              in your Supabase SQL Editor to create the community tables, enable
              RLS, and persist live posts, upvotes, and comments.
            </div>
          </div>
        )}

        {feedbackBanner && (
          <div
            className={`mt-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs sm:text-sm ${
              feedbackBanner.type === "error"
                ? "border-rose-200 bg-rose-50 text-rose-800"
                : "border-indigo-200 bg-indigo-50 text-indigo-800"
            }`}
          >
            <span>{feedbackBanner.text}</span>
            <button
              type="button"
              onClick={() => setFeedbackBanner(null)}
              className="rounded-lg p-1 hover:bg-black/5"
              aria-label="Dismiss notice"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </section>

      {/* Top Filter Bar */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        {/* Horizontal Scrollable Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory("All")}
            className={`min-h-[40px] shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
              selectedCategory === "All"
                ? "border-indigo-600 bg-indigo-600 text-white"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
            }`}
          >
            All Topics
          </button>
          {COMMUNITY_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`min-h-[40px] shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                selectedCategory === category
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        {/* Search & Sort Controls */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search admits, countries (e.g., Germany, Italy), exams, or tips..."
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="flex items-center justify-between gap-2 sm:justify-end">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setSortBy("latest")}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                  sortBy === "latest"
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                Latest
              </button>
              <button
                type="button"
                onClick={() => setSortBy("upvoted")}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                  sortBy === "upvoted"
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                Most Upvoted
              </button>
            </div>
            <span className="text-xs font-medium text-slate-500">
              {filteredPosts.length}{" "}
              {filteredPosts.length === 1 ? "post" : "posts"}
            </span>
          </div>
        </div>
      </section>

      {/* Feed List */}
      {filteredPosts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <MessageSquare className="mx-auto h-9 w-9 text-slate-300" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            No matching discussions found
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Try another category or be the first to start a discussion!
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory("All");
              setSearchQuery("");
            }}
            className="mt-4 inline-flex min-h-[44px] items-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPosts.map((post) => {
            const deletable = canDeletePost(post);
            return (
              <article
                key={post.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-indigo-200 sm:p-5"
              >
                {/* Author & Tags Header */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">
                      {getInitials(post.author_name)}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-slate-900">
                          {post.author_name}
                        </span>
                        {post.author_username && (
                          <span className="font-mono text-xs text-slate-500">
                            @{post.author_username}
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            post.author_badge === "Admin"
                              ? "bg-indigo-600 text-white"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {post.author_badge}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {formatTimeAgo(post.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        CATEGORY_STYLES[post.category]
                      }`}
                    >
                      {post.category}
                    </span>
                    {post.country_tag && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        <Globe className="h-3 w-3 text-slate-400" />
                        {post.country_tag}
                      </span>
                    )}
                  </div>
                </div>

                {/* Clickable Content Preview */}
                <button
                  type="button"
                  onClick={() => setActivePostId(post.id)}
                  className="mt-3 block w-full text-left focus:outline-none"
                >
                  <h2 className="text-base font-bold text-slate-900 transition hover:text-indigo-700 sm:text-lg">
                    {post.title}
                  </h2>
                  <p className="mt-1.5 line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                    {post.content}
                  </p>
                </button>

                {/* Action Footer */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleUpvote(post)}
                      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                        post.user_has_upvoted
                          ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <ArrowBigUp
                        className={`h-4 w-4 ${
                          post.user_has_upvoted ? "fill-indigo-600" : ""
                        }`}
                      />
                      <span>{post.upvotes_count}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActivePostId(post.id)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:text-sm"
                    >
                      <MessageSquare className="h-4 w-4 text-slate-500" />
                      <span>
                        {post.comments_count}{" "}
                        {post.comments_count === 1 ? "Reply" : "Replies"}
                      </span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActivePostId(post.id)}
                      className="inline-flex min-h-[44px] items-center rounded-xl px-3 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 sm:text-sm"
                    >
                      Read &amp; Discuss →
                    </button>

                    {deletable && !migrationPending && (
                      <>
                        {confirmDeletePostId === post.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingPostId === post.id}
                              onClick={() => handleDeletePost(post.id)}
                              className="inline-flex min-h-[40px] items-center rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                            >
                              {deletingPostId === post.id
                                ? "Deleting..."
                                : "Confirm"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePostId(null)}
                              className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePostId(post.id)}
                            aria-label="Delete post"
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create Post Modal */}
      {isComposerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-post-title"
        >
          <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:max-w-lg sm:rounded-2xl sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2
                  id="create-post-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Share with the Community
                </h2>
                <p className="text-xs text-slate-500">
                  Posting as <span className="font-semibold">{authorName}</span>{" "}
                  ({authorBadge})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsComposerOpen(false)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePost} className="mt-4 space-y-4">
              {composerError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                  {composerError}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Title *
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  placeholder="e.g., Got shortlisted for DAAD EPOS — my timeline & tips"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Category *
                  </label>
                  <select
                    value={postCategory}
                    onChange={(e) =>
                      setPostCategory(e.target.value as CommunityCategory)
                    }
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  >
                    {COMMUNITY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Country / Scholarship (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={48}
                    value={postCountryTag}
                    onChange={(e) => setPostCountryTag(e.target.value)}
                    placeholder="e.g., Italy · DSU or Germany"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Details *
                </label>
                <textarea
                  required
                  rows={5}
                  value={postContent}
                  onChange={(e) => setPostContent(e.target.value)}
                  placeholder="Share your marks/exam profile, timeline, mistakes to avoid, or ask a specific question..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setIsComposerOpen(false)}
                  className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingPost}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {isCreatingPost && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  Publish Post
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Post Detail & Comments Drawer */}
      {activePost && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-end bg-slate-900/50 backdrop-blur-sm sm:items-stretch"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-post-title"
        >
          <div className="flex h-[88vh] w-full flex-col rounded-t-2xl bg-white shadow-2xl sm:h-full sm:max-w-xl sm:rounded-none">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 sm:px-6">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    CATEGORY_STYLES[activePost.category]
                  }`}
                >
                  {activePost.category}
                </span>
                {activePost.country_tag && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    <Globe className="h-3 w-3 text-slate-400" />
                    {activePost.country_tag}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActivePostId(null)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                aria-label="Close discussion"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Post + Replies */}
            <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6">
              <div>
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">
                    {getInitials(activePost.author_name)}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold text-slate-900">
                        {activePost.author_name}
                      </span>
                      {activePost.author_username && (
                        <span className="font-mono text-xs text-slate-500">
                          @{activePost.author_username}
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          activePost.author_badge === "Admin"
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {activePost.author_badge}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {formatTimeAgo(activePost.created_at)}
                    </p>
                  </div>
                </div>

                <h2
                  id="detail-post-title"
                  className="mt-3 text-lg font-bold text-slate-900 sm:text-xl"
                >
                  {activePost.title}
                </h2>
                <p className="mt-2.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                  {activePost.content}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-y border-slate-100 py-3">
                  <button
                    type="button"
                    onClick={() => handleToggleUpvote(activePost)}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
                      activePost.user_has_upvoted
                        ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <ArrowBigUp
                      className={`h-4 w-4 ${
                        activePost.user_has_upvoted ? "fill-indigo-600" : ""
                      }`}
                    />
                    {activePost.user_has_upvoted ? "Upvoted" : "Upvote"} (
                    {activePost.upvotes_count})
                  </button>

                  {canDeletePost(activePost) && !migrationPending && (
                    <button
                      type="button"
                      disabled={deletingPostId === activePost.id}
                      onClick={() => handleDeletePost(activePost.id)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {deletingPostId === activePost.id
                        ? "Deleting..."
                        : "Delete Post"}
                    </button>
                  )}
                </div>
              </div>

              {/* Comments Section */}
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Replies ({comments.length})
                </h3>

                {loadingComments ? (
                  <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                    Loading replies...
                  </div>
                ) : comments.length === 0 ? (
                  <p className="py-6 text-sm text-slate-500">
                    No replies yet. Be the first to help or chime in!
                  </p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {comments.map((comment) => (
                      <div
                        key={comment.id}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-900">
                              {comment.author_name}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {formatTimeAgo(comment.created_at)}
                            </span>
                          </div>
                          {canDeleteComment(comment) && !migrationPending && (
                            <button
                              type="button"
                              disabled={deletingCommentId === comment.id}
                              onClick={() => handleDeleteComment(comment.id)}
                              aria-label="Delete reply"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="mt-1.5 whitespace-pre-line text-sm text-slate-700">
                          {comment.content}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Reply Composer */}
            <form
              onSubmit={handleAddComment}
              className="border-t border-slate-200 bg-slate-50 p-3.5 sm:px-6 sm:py-4"
            >
              <div className="flex items-end gap-2">
                <textarea
                  rows={2}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a helpful reply or follow-up..."
                  className="min-h-[44px] flex-1 resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />
                <button
                  type="submit"
                  disabled={isPostingComment || !commentText.trim()}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isPostingComment ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span className="hidden sm:inline">Reply</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
