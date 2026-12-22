import React from 'react';
import { Bookmark } from 'lucide-react';
import { PostCard } from './PostCard';
import { PostItem } from '../types/connectly';

interface SavedPostsPageProps {
  posts: PostItem[];
  savedIds: Set<string>;
  onOpenAuthor: (uid: string) => void;
}

export const SavedPostsPage: React.FC<SavedPostsPageProps> = ({
  posts,
  savedIds,
  onOpenAuthor,
}) => {
  const savedPosts = posts.filter((p) => savedIds.has(p.id));

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white flex items-center gap-2">
          <Bookmark className="h-6 w-6 text-sky-600 dark:text-sky-400" />
          Saved Posts
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Private bookmarks stored strictly in your account.
        </p>
      </div>

      {savedPosts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          No saved posts yet. Click Save on any post in the feed to bookmark it here.
        </div>
      ) : (
        <div className="space-y-4">
          {savedPosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              isSaved
              onOpenAuthor={onOpenAuthor}
            />
          ))}
        </div>
      )}
    </div>
  );
};
