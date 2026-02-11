import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';

const STALE = {
  never: Infinity,
  config: Infinity,
  categories: 5 * 60 * 1000,
  forums: 5 * 60 * 1000,
  users: 3 * 60 * 1000,
  forumInfo: 60 * 1000,
  models: 5 * 60 * 1000,
  topics: 0,
};

export function useConfig() {
  return useQuery({
    queryKey: ['config'],
    queryFn: () => api.get<{ hasApiKey?: boolean; personas?: unknown[]; questionerPersonas?: unknown[] }>('/api/config'),
    staleTime: STALE.config,
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get<unknown>('/api/categories'),
    staleTime: STALE.categories,
    select: (d) => {
      if (Array.isArray(d)) return d as { id: number; name: string }[];
      if (d && typeof d === 'object' && 'categories' in d && Array.isArray((d as { categories: unknown }).categories)) {
        return (d as { categories: { id: number; name: string }[] }).categories;
      }
      return [];
    },
  });
}

export function useForums(categoryId?: number) {
  return useQuery({
    queryKey: ['forums', categoryId ?? 'all'],
    queryFn: async () => {
      const path = categoryId != null ? `/api/forums?category_id=${categoryId}` : '/api/forums';
      return api.get<{ id: number; name: string; parent_id?: number }[]>(path);
    },
    staleTime: STALE.forums,
    select: (d) => {
      if (Array.isArray(d)) return d as { id: number; name: string; parent_id?: number }[];
      if (d && typeof d === 'object' && 'forums' in d && Array.isArray((d as { forums: unknown }).forums)) {
        return (d as { forums: { id: number; name: string; parent_id?: number }[] }).forums;
      }
      return [];
    },
  });
}

export function useTopics(forumId: number | null) {
  return useQuery({
    queryKey: ['topics', forumId],
    queryFn: () => api.get<unknown>(`/api/topics?forum_id=${forumId}`),
    enabled: forumId != null && forumId > 0,
    staleTime: STALE.topics,
    select: (d) => {
      if (Array.isArray(d)) return d as { id: number; name?: string }[];
      if (d && typeof d === 'object' && 'topics' in d && Array.isArray((d as { topics: unknown }).topics)) {
        return (d as { topics: { id: number; name?: string }[] }).topics;
      }
      return [];
    },
  });
}

export function useUsers() {
  return useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const r = await api.get<{ users?: { id: number; display_name?: string; login?: string; persona_id?: number; model_name?: string }[] }>('/api/users');
      return r.users ?? [];
    },
    staleTime: STALE.users,
    select: (d) => (Array.isArray(d) ? d : []),
  });
}

export function useForumInfo() {
  return useQuery({
    queryKey: ['forumInfo'],
    queryFn: async () => {
      const r = await api.get<{ info?: string }>('/api/forum-info');
      return r.info ?? '';
    },
    staleTime: STALE.forumInfo,
  });
}

export function useModels() {
  return useQuery({
    queryKey: ['models'],
    queryFn: async () => {
      const r = await api.get<{ models?: { id: string; name: string; base_url?: string; weight?: number; connected?: boolean }[] }>('/api/models');
      return r.models ?? [];
    },
    staleTime: STALE.models,
    select: (d) => (Array.isArray(d) ? d : []),
  });
}

export function useReactionsStats(forumId?: number) {
  return useQuery({
    queryKey: ['reactionsStats', forumId ?? 'all'],
    queryFn: async () => {
      const path = forumId != null ? `/api/reactions/stats?forum_id=${forumId}` : '/api/reactions/stats';
      return api.get<{ posts?: { post_id: number; topic_id: number; forum_id: number; likes_count: number }[]; user_count?: number }>(path);
    },
    staleTime: 60 * 1000,
  });
}

export function useSaveForumInfo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (info: string) => api.post('/api/forum-info', { info }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['forumInfo'] }),
  });
}

export function useCreateTopic() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { forum_id: number; subject: string; content: string; author_id?: number | null }) =>
      api.post('/api/topics', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['topics'] });
    },
  });
}

export function useCreatePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { topic_id: number; content: string; author_id?: number | null }) =>
      api.post('/api/posts', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['topics'] });
    },
  });
}

export function usePosts(topicId: number | null) {
  return useQuery({
    queryKey: ['posts', topicId],
    queryFn: () => api.get<{ text?: string }[]>(`/api/posts?topic_id=${topicId}`),
    enabled: topicId != null && topicId > 0,
  });
}

export function useGenerateTopic() {
  return useMutation({
    mutationFn: (body: {
      forumName: string;
      categoryName?: string;
      theme?: string;
      personaId?: number;
      forumInfo?: string;
      authorId?: number;
    }) => api.post<{ title: string; content: string; personaName?: string; model?: string }>('/api/ai/generate-topic', body),
  });
}

export function useGenerateReply() {
  return useMutation({
    mutationFn: (body: {
      topicTitle: string;
      topicContent: string;
      context?: string;
      personaId?: number;
      forumName?: string;
      categoryName?: string;
      forumInfo?: string;
      authorId?: number;
    }) => api.post<{ content: string; personaName?: string; model?: string }>('/api/ai/generate-reply', body),
  });
}
