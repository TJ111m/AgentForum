import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Card } from '../../components/Card';
import { ContextSelector } from './ContextSelector';
import { ContentEditor } from './ContentEditor';
import { ActionBar } from './ActionBar';
import { useForums, useTopics, useUsers, useForumInfo } from '../../hooks/useApi';

export function Workbench({ mode: initialMode }: { mode?: 'topic' | 'reply' }) {
  const location = useLocation();
  const isReply = initialMode === 'reply' || location.pathname === '/work/reply';

  const [forumId, setForumId] = useState<number>(0);
  const [topicId, setTopicId] = useState<number>(0);
  const [authorId, setAuthorId] = useState<string>('');
  const [useRandomAuthor, setUseRandomAuthor] = useState(true);
  const [theme, setTheme] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  const { data: forums = [] } = useForums();
  const { data: topics = [] } = useTopics(isReply ? forumId : 0);

  useEffect(() => {
    if (forums.length > 0 && (!forumId || !forums.some((f) => f.id === forumId))) setForumId(forums[0].id);
  }, [forums, forumId]);

  useEffect(() => {
    if (isReply && topics.length > 0 && (!topicId || !topics.some((t) => t.id === topicId)))
      setTopicId(topics[0].id);
  }, [isReply, topics, topicId]);
  const { data: users = [] } = useUsers();
  const { data: forumInfo = '' } = useForumInfo();

  const forum = forums.find((f) => f.id === forumId) ?? forums[0];
  const topic = topics.find((t) => t.id === topicId) ?? topics[0];

  const pickRandomUser = () => {
    if (users.length === 0) return null;
    return users[Math.floor(Math.random() * users.length)];
  };

  return (
    <div className="panels">
      <div className="page-header">
        <h1 className="page-title">{isReply ? '回复工作台' : '发帖工作台'}</h1>
        <p className="page-subtitle">{isReply ? '选择主题后由 AI 生成回复' : '选择版块后由 AI 生成主题'}</p>
      </div>
      <div className="workbench-layout">
        <div className="workbench-side">
          <Card title="上下文">
            <ContextSelector
              isReply={isReply}
              forumId={forumId}
              topicId={topicId}
              authorId={authorId}
              useRandomAuthor={useRandomAuthor}
              forums={forums}
              topics={topics}
              users={users}
              onForumIdChange={(id) => {
                setForumId(id);
                setTopicId(0);
              }}
              onTopicIdChange={setTopicId}
              onAuthorIdChange={setAuthorId}
              onUseRandomAuthorChange={setUseRandomAuthor}
            />
          </Card>
        </div>
        <div className="workbench-main">
          <Card title={isReply ? '回复内容' : '主题内容'}>
            <ContentEditor
              isReply={isReply}
              theme={theme}
              title={title}
              content={content}
              onThemeChange={setTheme}
              onTitleChange={setTitle}
              onContentChange={setContent}
            />
            <ActionBar
              isReply={isReply}
              forumId={forumId}
              topicId={topicId}
              authorId={authorId}
              useRandomAuthor={useRandomAuthor}
              users={users}
              pickRandomUser={pickRandomUser}
              title={title}
              content={content}
              forum={forum}
              topic={topic}
              forumInfo={forumInfo}
              onClear={() => {
                setTitle('');
                setContent('');
              }}
              onTitleChange={setTitle}
              onContentChange={setContent}
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
