import { NavLink } from 'react-router-dom';
import { Checkbox } from '../../components/ui/Checkbox';
import { Select } from '../../components/ui/Select';

interface Forum {
  id: number;
  name: string;
  parent_id?: number;
}

interface Topic {
  id: number;
  name?: string;
}

interface User {
  id: number;
  display_name?: string;
  login?: string;
}

interface ContextSelectorProps {
  isReply: boolean;
  forumId: number;
  topicId: number;
  authorId: string;
  useRandomAuthor: boolean;
  forums: Forum[];
  topics: Topic[];
  users: User[];
  onForumIdChange: (id: number) => void;
  onTopicIdChange: (id: number) => void;
  onAuthorIdChange: (id: string) => void;
  onUseRandomAuthorChange: (v: boolean) => void;
}

export function ContextSelector({
  isReply,
  forumId,
  topicId,
  authorId,
  useRandomAuthor,
  forums,
  topics,
  users,
  onForumIdChange,
  onTopicIdChange,
  onAuthorIdChange,
  onUseRandomAuthorChange,
}: ContextSelectorProps) {
  return (
    <div className="context-selector">
      <div className="mode-tabs">
        <NavLink to="/" className={({ isActive }) => `mode-tab ${isActive ? 'active' : ''}`} end>
          发帖
        </NavLink>
        <NavLink to="/work/reply" className={({ isActive }) => `mode-tab ${isActive ? 'active' : ''}`}>
          回复
        </NavLink>
      </div>

      <div className="form-grid">
        <Select
          label="版块"
          placeholder="请选择版块"
          value={forumId || ''}
          onChange={(e) => onForumIdChange(parseInt(e.target.value, 10) || 0)}
          options={forums.map((f) => ({ value: f.id, label: `${f.name} (ID:${f.id})` }))}
        />
        {isReply && (
          <Select
            label="主题"
            placeholder="请选择主题"
            value={topicId || ''}
            onChange={(e) => onTopicIdChange(parseInt(e.target.value, 10) || 0)}
            options={topics.map((t) => ({
              value: t.id,
              label: `${(t.name ?? '').slice(0, 45)} (ID:${t.id})`,
            }))}
          />
        )}
      </div>

      <div className="form-grid">
        <div>
          <label className="ui-select-label" style={{ marginBottom: 6, display: 'block' }}>发帖身份</label>
          <Checkbox
            checked={useRandomAuthor}
            onCheckedChange={onUseRandomAuthorChange}
            label="随机身份"
          />
          {!useRandomAuthor && (
            <div style={{ marginTop: 10 }}>
              <Select
                value={authorId}
                onChange={(e) => onAuthorIdChange(e.target.value)}
                placeholder="当前管理员"
                options={users.map((u) => ({
                  value: String(u.id),
                  label: `${u.display_name || u.login} (ID:${u.id})`,
                }))}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
