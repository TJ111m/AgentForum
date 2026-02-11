import { useState } from 'react';
import { Card } from '../../components/Card';
import { useToast } from '../../components/Toast';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { api } from '../../lib/api';
import { useQueryClient } from '@tanstack/react-query';
import { useConfig } from '../../hooks/useApi';

export function AgentCreateBlock() {
  const toast = useToast();
  const qc = useQueryClient();
  const { data: config } = useConfig();
  const personas = (config as { personasList?: { id: string; name: string }[] })?.personasList ?? [];
  const [count, setCount] = useState(10);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleBatch = async () => {
    setConfirmOpen(false);
    const n = Math.max(1, Math.min(50, count));
    if (n < 1 || n > 50) {
      toast('数量需在 1–50 之间', 'error');
      return;
    }
    setLoading(true);
    setProgress({ current: 0, total: n });
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    const rand = (len: number) => Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    try {
      const r = await api.post<{ credentials?: { username: string; email: string }[] }>('/api/ai/agent-credentials', { count: n });
      const creds = r.credentials || [];
      const pickPersonaId = () => (personas.length ? personas[Math.floor(Math.random() * personas.length)].id : undefined);
      let created = 0;
      for (let i = 0; i < creds.length; i++) {
        const { username, email } = creds[i];
        const password = rand(12);
        const personaId = pickPersonaId();
        try {
          await api.post('/api/users', {
            username,
            email,
            password,
            display_name: username,
            role: 'subscriber',
            persona_id: personaId,
          });
          created++;
        } catch (e) {
          toast(`${username}: ${(e as Error).message}`, 'error');
        }
        setProgress({ current: i + 1, total: creds.length });
        await new Promise((r) => setTimeout(r, 200));
      }
      if (created > 0) {
        toast(`成功创建 ${created} 个 Agent`);
        qc.invalidateQueries({ queryKey: ['users'] });
      }
      setProgress({ current: 0, total: 0 });
    } catch (e) {
      toast('AI 生成失败: ' + (e as Error).message, 'error');
      setProgress({ current: 0, total: 0 });
    } finally {
      setLoading(false);
    }
  };

  const n = Math.max(1, Math.min(50, count));

  return (
    <>
      <Card
        title="批量创建 Agent"
        desc="AI 将生成真实感的用户名和邮箱，并为每个 Agent 随机绑定一种人设。"
        className="batch-agent-card"
      >
        <div className="form-grid">
          <Input
            label="数量 (1–50)"
            type="number"
            min={1}
            max={50}
            value={count}
            onChange={(e) => setCount(parseInt(e.target.value, 10) || 10)}
            disabled={loading}
          />
        </div>
        <Button
          variant="primary"
          onClick={() => setConfirmOpen(true)}
          disabled={loading}
        >
          {loading ? `创建中 ${progress.current}/${progress.total}` : '批量创建'}
        </Button>
        {loading && progress.total > 0 && (
          <div className="progress-bar-wrap" style={{ marginTop: 12 }}>
            <div
              className="progress-bar"
              style={{ width: `${(progress.current / progress.total) * 100}%` }}
            />
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={confirmOpen}
        title="确认批量创建"
        description={<p>将创建 {n} 个 Agent 用户。</p>}
        confirmLabel="创建"
        cancelLabel="取消"
        onConfirm={handleBatch}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}
