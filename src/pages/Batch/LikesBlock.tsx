import { useState } from 'react';
import { Card } from '../../components/Card';
import { useToast } from '../../components/Toast';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { api } from '../../lib/api';
import { useForums, useReactionsStats } from '../../hooks/useApi';

export function LikesBlock() {
  const toast = useToast();
  const [forumId, setForumId] = useState<string>('');
  const [sliderVal, setSliderVal] = useState(20);
  const [loading, setLoading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const { data: forums = [] } = useForums();
  const { data: stats, refetch: refetchStats } = useReactionsStats(forumId ? parseInt(forumId, 10) : undefined);

  const posts = stats?.posts ?? [];
  const userCount = stats?.user_count ?? 0;
  const suggestedMax = Math.max(1, Math.floor(userCount / 2));
  const sliderMax = Math.min(100, suggestedMax);
  const postCount = posts.length;

  const handleRefresh = async () => {
    setConfirmOpen(false);
    setLoading(true);
    try {
      const body: { max_likes_per_post: number; forum_id?: number } = {
        max_likes_per_post: isNaN(sliderVal) ? 20 : sliderVal,
      };
      if (forumId) body.forum_id = parseInt(forumId, 10);
      const res = await api.post<{ updated_posts?: number; max_likes_per_post?: number }>('/api/reactions/refresh', body);
      toast(`已刷新 ${res.updated_posts ?? 0} 个帖子（首帖最多 ${res.max_likes_per_post ?? '-'} 赞）`);
      refetchStats();
    } catch (e) {
      toast((e as Error).message || '刷新失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Card
        title="批量点赞"
        desc="仅对帖子添加点赞。每帖点赞数为随机，但服从反比例概率：点赞数越高被抽到的概率越低。"
      >
        <div className="form-grid">
          <Select
            label="版块（不选则全部）"
            placeholder="全部版块"
            value={forumId}
            onChange={(e) => setForumId(e.target.value)}
            options={forums.map((f) => ({ value: String(f.id), label: `${f.name} (ID:${f.id})` }))}
          />
        </div>
        <div className="likes-slider-wrap" style={{ marginTop: '1rem' }}>
          <label>
            每帖最多点赞数（首帖上限）
            <span className="likes-slider-value">{sliderVal}</span>
          </label>
          <input
            type="range"
            min={0}
            max={sliderMax}
            value={sliderVal}
            step={1}
            className="likes-slider"
            onChange={(e) => setSliderVal(parseInt(e.target.value, 10))}
          />
        </div>
        <div style={{ marginTop: '1rem' }}>
          <Button
            variant="primary"
            onClick={() => setConfirmOpen(true)}
            disabled={loading}
          >
            {loading ? '刷新中…' : '一键刷新点赞数'}
          </Button>
        </div>
        <h3 style={{ marginTop: '1.5rem' }}>当前点赞统计</h3>
        <div className="table-wrap">
          {posts.length === 0 ? (
            <p className="empty-hint">
              当前范围暂无帖子。注册用户数: {userCount}，滑块上限: {suggestedMax}
            </p>
          ) : (
            <>
              <p className="hint">
                注册用户数: {userCount}；当前共 {postCount} 帖，总点赞数:{' '}
                {posts.reduce((s, p) => s + (p.likes_count || 0), 0)}
              </p>
              <table>
                <thead>
                  <tr>
                    <th>帖子 ID</th>
                    <th>主题 ID</th>
                    <th>版块 ID</th>
                    <th>点赞数</th>
                  </tr>
                </thead>
                <tbody>
                  {posts.slice(0, 20).map((p) => (
                    <tr key={p.post_id}>
                      <td>{p.post_id}</td>
                      <td>{p.topic_id}</td>
                      <td>{p.forum_id}</td>
                      <td>{p.likes_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {posts.length > 20 && <p className="hint">仅显示前 20 条</p>}
            </>
          )}
        </div>
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        title="确认批量点赞"
        description={
          <p>
            {forumId ? `将刷新选定版块内的帖子` : '将刷新全部版块的帖子'}，每帖最多 {sliderVal} 个点赞。
            {postCount > 0 && ` 当前范围约 ${postCount} 个帖子。`}
          </p>
        }
        confirmLabel="执行"
        cancelLabel="取消"
        onConfirm={handleRefresh}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
