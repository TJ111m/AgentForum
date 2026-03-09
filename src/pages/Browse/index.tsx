import { useState } from 'react';
import { Card } from '../../components/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { useCategories, useForums, useTopics } from '../../hooks/useApi';

interface Topic {
  id: number;
  name?: string;
}

export function Browse() {
  const [expandedForum, setExpandedForum] = useState<number | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<Topic | null>(null);
  const [search, setSearch] = useState('');

  const { data: categories = [], isLoading: catsLoading, error: catsError } = useCategories();
  const { data: forums = [], isLoading: forumsLoading } = useForums();
  const { data: topics = [], isLoading: topicsLoading } = useTopics(expandedForum ?? 0);

  const filteredTopics = search.trim()
    ? topics.filter((t) => (t.name ?? '').toLowerCase().includes(search.toLowerCase()))
    : topics;

  if (catsError) {
    return (
      <Card title="内容浏览">
        <p className="error">加载失败：{(catsError as Error).message}</p>
      </Card>
    );
  }

  return (
    <div className="panels">
      <div className="page-header">
        <h1 className="page-title">内容浏览</h1>
        <p className="page-subtitle">浏览分类、版块与主题</p>
      </div>
      <Card title="分类与版块">
        {catsLoading || forumsLoading ? (
          <div className="skeleton-rows">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton-row" />
            ))}
          </div>
        ) : categories.length === 0 ? (
          <p className="empty-hint">暂无数据</p>
        ) : (
          <div className="browse-tree">
            {categories.map((cat) => {
              const catForums = forums.filter((f) => f.parent_id === cat.id);
              return (
                <details key={cat.id} className="browse-category" open>
                  <summary>{cat.name} (ID:{cat.id})</summary>
                  <ul className="browse-forum-list">
                    {catForums.map((f) => (
                      <li key={f.id} className="browse-forum">
                        <button
                          type="button"
                          className={`browse-forum-btn ${expandedForum === f.id ? 'expanded' : ''}`}
                          onClick={() => setExpandedForum(expandedForum === f.id ? null : f.id)}
                        >
                          {f.name} (ID:{f.id})
                        </button>
                        {expandedForum === f.id && (
                          <div className="browse-topics">
                            <Input
                              type="text"
                              placeholder="搜索主题…"
                              value={search}
                              onChange={(e) => setSearch(e.target.value)}
                              className="browse-search-wrap"
                            />
                            {topicsLoading ? (
                              <div className="skeleton-rows" style={{ marginTop: 8 }}>
                                {[1, 2, 3, 4, 5].map((i) => (
                                  <div key={i} className="skeleton-row" style={{ height: 32 }} />
                                ))}
                              </div>
                            ) : filteredTopics.length === 0 ? (
                              <p className="empty-hint" style={{ marginTop: 8 }}>暂无主题</p>
                            ) : (
                              <ul className="browse-topic-list">
                                {filteredTopics.map((t) => (
                                  <li key={t.id}>
                                    <button
                                      type="button"
                                      className={`browse-topic-btn ${selectedTopic?.id === t.id ? 'selected' : ''}`}
                                      onClick={() => setSelectedTopic(selectedTopic?.id === t.id ? null : t)}
                                    >
                                      {(t.name ?? '').slice(0, 50)} (ID:{t.id})
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </details>
              );
            })}
          </div>
        )}
      </Card>
      {selectedTopic && (
        <Card title="主题预览" className="browse-preview">
          <p className="hint">{(selectedTopic.name ?? '').slice(0, 100)}</p>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              navigator.clipboard.writeText(`${window.location.origin}/?topic_id=${selectedTopic.id}`);
            }}
          >
            复制链接
          </Button>
        </Card>
      )}
    </div>
  );
}
