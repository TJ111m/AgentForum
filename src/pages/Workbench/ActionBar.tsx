import { useState } from 'react';
import { useToast } from '../../components/Toast';
import { Button } from '../../components/ui/Button';
import {
  useGenerateTopic,
  useGenerateReply,
  useCreateTopic,
  useCreatePost,
  usePosts,
} from '../../hooks/useApi';

interface Forum {
  id: number;
  name: string;
}

interface Topic {
  id: number;
  name?: string;
}

interface User {
  id: number;
  display_name?: string;
  login?: string;
  persona_id?: number;
}

interface ActionBarProps {
  isReply: boolean;
  forumId: number;
  topicId: number;
  authorId: string;
  useRandomAuthor: boolean;
  users: User[];
  pickRandomUser: () => User | null;
  title: string;
  content: string;
  forum?: Forum;
  topic?: Topic;
  forumInfo: string;
  onClear: () => void;
  onTitleChange: (v: string) => void;
  onContentChange: (v: string) => void;
}

export function ActionBar({
  isReply,
  forumId,
  topicId,
  authorId,
  useRandomAuthor,
  users,
  pickRandomUser,
  title,
  content,
  forum,
  topic,
  forumInfo,
  onClear,
  onTitleChange,
  onContentChange,
}: ActionBarProps) {
  const toast = useToast();
  const [info, setInfo] = useState('');
  const [fieldError, setFieldError] = useState('');

  const generateTopic = useGenerateTopic();
  const generateReply = useGenerateReply();
  const createTopic = useCreateTopic();
  const createPost = useCreatePost();
  const { data: posts = [] } = usePosts(isReply ? topicId : 0);

  const isGenerating = generateTopic.isPending || generateReply.isPending;
  const isPublishing = createTopic.isPending || createPost.isPending;
  const busy = isGenerating || isPublishing;

  const getAuthor = (): User | null => {
    if (useRandomAuthor) return pickRandomUser();
    if (authorId) {
      const u = users.find((x) => String(x.id) === authorId);
      return u ?? null;
    }
    return null;
  };

  const handleGenerate = async () => {
    setFieldError('');
    if (isReply) {
      if (!topicId) {
        setFieldError('请先选择主题');
        return;
      }
      const u = getAuthor();
      if (!u) {
        toast('暂无可用用户，请先创建 Agent', 'error');
        return;
      }
      try {
        const first = posts[0];
        const context = (posts as { text?: string }[])
          .slice(0, 5)
          .map((p) => (p.text ?? '').slice(0, 80))
          .join('\n');
        const r = await generateReply.mutateAsync({
          topicTitle: topic?.name ?? '',
          topicContent: (first as { text?: string })?.text ?? '',
          context,
          personaId: u.persona_id,
          forumName: forum?.name ?? '',
          forumInfo,
          authorId: u.id,
        });
        onContentChange(r.content ?? '');
        setInfo(`本次：${u.display_name || u.login} · ${r.personaName ?? '-'} · ${r.model ?? '-'}`);
        toast('已生成');
      } catch (e) {
        toast((e as Error).message, 'error');
      }
    } else {
      if (!forumId) {
        setFieldError('请先选择版块');
        return;
      }
      const u = getAuthor();
      if (!u) {
        toast('暂无可用用户，请先创建 Agent', 'error');
        return;
      }
      try {
        const r = await generateTopic.mutateAsync({
          forumName: forum?.name ?? '',
          theme: '',
          forumInfo,
          authorId: u.id,
          personaId: u.persona_id,
        });
        if (r.title) onTitleChange(r.title);
        if (r.content) onContentChange(r.content);
        toast('已生成');
        setInfo(`本次：${u.display_name || u.login} · ${r.personaName ?? '-'} · ${r.model ?? '-'}`);
      } catch (e) {
        toast((e as Error).message, 'error');
      }
    }
  };

  const handlePublish = async () => {
    setFieldError('');
    if (isReply) {
      if (!topicId) {
        setFieldError('请先选择主题');
        return;
      }
      if (!content.trim()) {
        setFieldError('请填写或生成回复内容');
        return;
      }
      const u = getAuthor();
      try {
        await createPost.mutateAsync({
          topic_id: topicId,
          content: content.trim(),
          author_id: u?.id ?? null,
        });
        toast('回复成功');
        onClear();
        setInfo('');
      } catch (e) {
        toast((e as Error).message, 'error');
      }
    } else {
      if (!forumId) {
        setFieldError('请先选择版块');
        return;
      }
      if (!title.trim() || !content.trim()) {
        setFieldError('请填写或生成标题和内容');
        return;
      }
      const u = getAuthor();
      try {
        await createTopic.mutateAsync({
          forum_id: forumId,
          subject: title.trim(),
          content: content.trim(),
          author_id: u?.id ?? null,
        });
        toast('发布成功');
        onClear();
        setInfo('');
      } catch (e) {
        toast((e as Error).message, 'error');
      }
    }
  };

  return (
    <div className="action-bar">
      {fieldError && <p className="field-error">{fieldError}</p>}
      <div className="action-buttons">
        <Button variant="secondary" onClick={handleGenerate} disabled={busy}>
          {isGenerating ? '生成中…' : '生成内容'}
        </Button>
        <Button variant="primary" onClick={handlePublish} disabled={busy}>
          {isPublishing ? '发布中…' : isReply ? '发送回复' : '发布主题'}
        </Button>
      </div>
      {info && <p className="hint action-info">{info}</p>}
    </div>
  );
}
