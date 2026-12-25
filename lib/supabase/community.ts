import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CommunityCategory,
  CommunityComment,
  CommunityPost,
} from "@/lib/types";

export const COMMUNITY_CATEGORIES: CommunityCategory[] = [
  "Admit / Result",
  "Scholarship Tips",
  "SOP & CV Review",
  "Exam Prep",
  "Visa & Finance",
  "Doubts",
];

const FALLBACK_POSTS: CommunityPost[] = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    user_id: null,
    author_name: "Rohan Kulkarni",
    author_badge: "UG Admit",
    title:
      "Got Sapienza Applied CS & AI + LAZIO DiSCo DSU (~€7,072/yr) — Full Breakdown",
    content:
      "Sharing my timeline from CBSE Class 12 (86%) to Sapienza Rome! Scored 41/50 on CEnT-S in March and submitted my Tehsildar Family Income Certificate + parents' ITR after MEA Apostille and Italian translation. Key tip: keep ~₹2.7L liquid upfront because the first DSU stipend tranche lands in November/December after you submit your Italian IBAN and rent contract.",
    category: "Admit / Result",
    country_tag: "Italy",
    upvotes_count: 24,
    comments_count: 2,
    created_at: new Date(Date.now() - 5 * 86400000).toISOString(),
    user_has_upvoted: false,
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    user_id: null,
    author_name: "Ananya Verma",
    author_badge: "PG Scholar",
    title: "DAAD Germany + APS India Checklist: Don't Wait Until September",
    content:
      "If you are targeting TU Munich or RWTH Aachen for Fall, apply for your APS India certificate at least 8–10 weeks before university portals close. Having your DigiLocker/official university marksheets verified early saves huge stress. Also, for DAAD EPOS, your 2 years of work experience letters must clearly state full-time dates and responsibilities on company letterhead.",
    category: "Scholarship Tips",
    country_tag: "Germany",
    upvotes_count: 19,
    comments_count: 1,
    created_at: new Date(Date.now() - 4 * 86400000).toISOString(),
    user_has_upvoted: false,
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    user_id: null,
    author_name: "Kabir Malhotra",
    author_badge: "PG Applicant",
    title: "How I jumped from 6.5 to 7.5 Band in IELTS + 318 GRE in 5 Weeks",
    content:
      "For IELTS Writing Task 2, focus on clear paragraph topic sentences and zero memorized templates—Cambridge official tests 16–19 are plenty. For GRE Quant (167Q), GregMat's timed mini-sections + error log helped me eliminate silly traps. Happy to share my daily schedule if anyone needs it!",
    category: "Exam Prep",
    country_tag: "USA",
    upvotes_count: 16,
    comments_count: 1,
    created_at: new Date(Date.now() - 3 * 86400000).toISOString(),
    user_has_upvoted: false,
  },
  {
    id: "11111111-1111-4111-8111-111111111104",
    user_id: null,
    author_name: "Meera Nair",
    author_badge: "PG Admit",
    title: "ETH Zurich ESOP & TU Delft CV Format: Quantify Every Bullet",
    content:
      'European admissions committees prefer a clean tabular CV (Europass-inspired, 1–2 pages) with explicit Indian CGPA/percentage context and CEFR language levels. Instead of writing "Built an ML project", write "Trained a ResNet classifier on 12k medical images, improving F1 by 8.4%". Used ScholarPath\'s CV Builder and got shortlisted at TU Delft!',
    category: "SOP & CV Review",
    country_tag: "Netherlands",
    upvotes_count: 14,
    comments_count: 0,
    created_at: new Date(Date.now() - 2 * 86400000).toISOString(),
    user_has_upvoted: false,
  },
  {
    id: "11111111-1111-4111-8111-111111111105",
    user_id: null,
    author_name: "Malik Saqib",
    author_badge: "Admin",
    title:
      "German Blocked Account (€11,904) vs Full Scholarships — Upfront INR Reality Check",
    content:
      'Many Indian students assume "free German public tuition" means ₹0 upfront. Remember that unless you hold a full-stipend award like DAAD/Heinrich Böll, the German student visa requires ~€11,904 (~₹10.9L) in a Blocked Account (Expatrio/Coracle). If your budget is under ₹3L upfront, compare Italy DSU (~₹2.75L buffer), Stipendium Hungaricum (~₹1.25L), and Türkiye Bursları (~₹45k)!',
    category: "Visa & Finance",
    country_tag: "Germany",
    upvotes_count: 29,
    comments_count: 1,
    created_at: new Date(Date.now() - 86400000).toISOString(),
    user_has_upvoted: false,
  },
  {
    id: "11111111-1111-4111-8111-111111111106",
    user_id: null,
    author_name: "Zoya Khan",
    author_badge: "UG Applicant",
    title:
      "Doubt: Can Class 12 students apply to Stipendium Hungaricum with predicted grades?",
    content:
      "My CBSE Class 12 board exams finish in March 2027, whereas the Stipendium Hungaricum DreamApply deadline is 15 Jan 2027. Can I upload my Class 10 + Class 11 marksheets and a school-signed predicted transcript now and submit the final board certificate later?",
    category: "Doubts",
    country_tag: "Hungary",
    upvotes_count: 11,
    comments_count: 1,
    created_at: new Date(Date.now() - 8 * 3600000).toISOString(),
    user_has_upvoted: false,
  },
];

const FALLBACK_COMMENTS: Record<string, CommunityComment[]> = {
  "11111111-1111-4111-8111-111111111101": [
    {
      id: "22222222-2222-4222-8222-222222222201",
      post_id: "11111111-1111-4111-8111-111111111101",
      user_id: null,
      author_name: "Aditi Rao",
      content:
        "Congrats Rohan! Did you go through CIMEA or the Italian Embassy Declaration of Value (DoV) for your Class 12 CBSE certificate?",
      created_at: new Date(Date.now() - 4 * 86400000).toISOString(),
    },
    {
      id: "22222222-2222-4222-8222-222222222202",
      post_id: "11111111-1111-4111-8111-111111111101",
      user_id: null,
      author_name: "Rohan Kulkarni",
      content:
        "I used CIMEA Statement of Comparability & Verification—super fast (around 3 weeks) and accepted smoothly by Sapienza + VFS!",
      created_at: new Date(Date.now() - 3 * 86400000).toISOString(),
    },
  ],
  "11111111-1111-4111-8111-111111111106": [
    {
      id: "22222222-2222-4222-8222-222222222206",
      post_id: "11111111-1111-4111-8111-111111111106",
      user_id: null,
      author_name: "Malik Saqib",
      content:
        "Yes! Upload Class 10 + 11 marksheets, pre-board/predicted transcript, and a signed declaration that final CBSE results will be uploaded by August 1.",
      created_at: new Date(Date.now() - 5 * 3600000).toISOString(),
    },
  ],
};

function isMissingTableError(message?: string | null): boolean {
  if (!message) return false;
  return (
    message.includes("schema cache") ||
    message.includes("does not exist") ||
    message.includes("Could not find the table")
  );
}

export async function fetchCommunityFeed(
  supabase: SupabaseClient,
  userId: string
): Promise<{
  posts: CommunityPost[];
  migrationPending: boolean;
  error: string | null;
}> {
  const [{ data: postsData, error: postsErr }, { data: upvotesData }] =
    await Promise.all([
      supabase
        .from("community_posts")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("community_upvotes")
        .select("post_id")
        .eq("user_id", userId),
    ]);

  if (postsErr) {
    if (isMissingTableError(postsErr.message)) {
      return {
        posts: FALLBACK_POSTS,
        migrationPending: true,
        error: null,
      };
    }
    return { posts: [], migrationPending: false, error: postsErr.message };
  }

  const upvotedIds = new Set(
    (upvotesData ?? []).map((row) =>
      String((row as { post_id: string }).post_id)
    )
  );

  const posts: CommunityPost[] = (postsData ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    const id = String(r.id);
    return {
      id,
      user_id: r.user_id ? String(r.user_id) : null,
      user_account_id: r.user_account_id ? String(r.user_account_id) : null,
      author_name: String(r.author_name ?? "Student"),
      author_username: r.author_username ? String(r.author_username) : null,
      author_badge: String(r.author_badge ?? "Applicant"),
      title: String(r.title ?? ""),
      content: String(r.content ?? ""),
      category: (r.category as CommunityCategory) ?? "Doubts",
      country_tag: r.country_tag ? String(r.country_tag) : null,
      upvotes_count: Number(r.upvotes_count ?? 0),
      comments_count: Number(r.comments_count ?? 0),
      created_at: String(r.created_at ?? new Date().toISOString()),
      user_has_upvoted: upvotedIds.has(id),
    };
  });

  return { posts, migrationPending: false, error: null };
}

export async function createCommunityPost(
  supabase: SupabaseClient,
  input: {
    userId: string;
    userAccountId?: string | null;
    authorName: string;
    authorUsername?: string | null;
    authorBadge: string;
    title: string;
    content: string;
    category: CommunityCategory;
    countryTag: string | null;
  }
): Promise<{ post: CommunityPost | null; error: string | null }> {
  const richPayload = {
    user_id: input.userId,
    user_account_id: input.userAccountId ?? null,
    author_name: input.authorName,
    author_username: input.authorUsername ?? null,
    author_badge: input.authorBadge,
    title: input.title,
    content: input.content,
    category: input.category,
    country_tag: input.countryTag,
  };

  let { data, error } = await supabase
    .from("community_posts")
    .insert(richPayload)
    .select("*")
    .single();

  if (
    error &&
    (error.message.includes("user_account_id") ||
      error.message.includes("author_username"))
  ) {
    const fallback = await supabase
      .from("community_posts")
      .insert({
        user_id: input.userId,
        author_name: input.authorName,
        author_badge: input.authorBadge,
        title: input.title,
        content: input.content,
        category: input.category,
        country_tag: input.countryTag,
      })
      .select("*")
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error || !data) {
    return { post: null, error: error?.message ?? "Failed to create post." };
  }

  const r = data as Record<string, unknown>;
  return {
    post: {
      id: String(r.id),
      user_id: r.user_id ? String(r.user_id) : null,
      user_account_id: r.user_account_id ? String(r.user_account_id) : null,
      author_name: String(r.author_name),
      author_username: r.author_username ? String(r.author_username) : null,
      author_badge: String(r.author_badge),
      title: String(r.title),
      content: String(r.content),
      category: r.category as CommunityCategory,
      country_tag: r.country_tag ? String(r.country_tag) : null,
      upvotes_count: Number(r.upvotes_count ?? 0),
      comments_count: Number(r.comments_count ?? 0),
      created_at: String(r.created_at),
      user_has_upvoted: false,
    },
    error: null,
  };
}

export async function deleteCommunityPost(
  supabase: SupabaseClient,
  postId: string
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from("community_posts")
    .delete()
    .eq("id", postId);
  return { error: error ? error.message : null };
}

export async function toggleCommunityUpvote(
  supabase: SupabaseClient,
  postId: string,
  userId: string,
  currentlyUpvoted: boolean,
  userAccountId?: string | null
): Promise<{ error: string | null }> {
  if (currentlyUpvoted) {
    const { error } = await supabase
      .from("community_upvotes")
      .delete()
      .eq("post_id", postId)
      .eq("user_id", userId);
    return { error: error ? error.message : null };
  }

  let { error } = await supabase.from("community_upvotes").insert({
    post_id: postId,
    user_id: userId,
    user_account_id: userAccountId ?? null,
  });

  if (error && error.message.includes("user_account_id")) {
    const fallback = await supabase
      .from("community_upvotes")
      .insert({ post_id: postId, user_id: userId });
    error = fallback.error;
  }

  return { error: error ? error.message : null };
}

export async function fetchPostComments(
  supabase: SupabaseClient,
  postId: string,
  migrationPending: boolean
): Promise<{ comments: CommunityComment[]; error: string | null }> {
  if (migrationPending) {
    return { comments: FALLBACK_COMMENTS[postId] ?? [], error: null };
  }

  const { data, error } = await supabase
    .from("community_comments")
    .select("*")
    .eq("post_id", postId)
    .order("created_at", { ascending: true });

  if (error) {
    return { comments: [], error: error.message };
  }

  const comments: CommunityComment[] = (data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: String(r.id),
      post_id: String(r.post_id),
      user_id: r.user_id ? String(r.user_id) : null,
      user_account_id: r.user_account_id ? String(r.user_account_id) : null,
      author_name: String(r.author_name ?? "Student"),
      author_username: r.author_username ? String(r.author_username) : null,
      content: String(r.content ?? ""),
      created_at: String(r.created_at ?? new Date().toISOString()),
    };
  });

  return { comments, error: null };
}

export async function createPostComment(
  supabase: SupabaseClient,
  input: {
    postId: string;
    userId: string;
    userAccountId?: string | null;
    authorName: string;
    authorUsername?: string | null;
    content: string;
  }
): Promise<{ comment: CommunityComment | null; error: string | null }> {
  let { data, error } = await supabase
    .from("community_comments")
    .insert({
      post_id: input.postId,
      user_id: input.userId,
      user_account_id: input.userAccountId ?? null,
      author_name: input.authorName,
      author_username: input.authorUsername ?? null,
      content: input.content,
    })
    .select("*")
    .single();

  if (
    error &&
    (error.message.includes("user_account_id") ||
      error.message.includes("author_username"))
  ) {
    const fallback = await supabase
      .from("community_comments")
      .insert({
        post_id: input.postId,
        user_id: input.userId,
        author_name: input.authorName,
        content: input.content,
      })
      .select("*")
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error || !data) {
    return { comment: null, error: error?.message ?? "Failed to post reply." };
  }

  const r = data as Record<string, unknown>;
  return {
    comment: {
      id: String(r.id),
      post_id: String(r.post_id),
      user_id: r.user_id ? String(r.user_id) : null,
      user_account_id: r.user_account_id ? String(r.user_account_id) : null,
      author_name: String(r.author_name),
      author_username: r.author_username ? String(r.author_username) : null,
      content: String(r.content),
      created_at: String(r.created_at),
    },
    error: null,
  };
}

export async function deletePostComment(
  supabase: SupabaseClient,
  commentId: string
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from("community_comments")
    .delete()
    .eq("id", commentId);
  return { error: error ? error.message : null };
}
