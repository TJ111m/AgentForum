import { useState } from 'react';
import { Card } from '../../components/Card';
import { useToast } from '../../components/Toast';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Checkbox } from '../../components/ui/Checkbox';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { api } from '../../lib/api';
import { useQueryClient } from '@tanstack/react-query';
import { useUsers, useConfig } from '../../hooks/useApi';

export function AgentManage() {
  const toast = useToast();
  const qc = useQueryClient();
  const { data: users = [], isLoading, error, refetch } = useUsers();
  const { data: config } = useConfig();
  const personas = (config as { personasList?: { id: string; name: string }[] })?.personasList ?? [];
  const [count, setCount] = useState(10);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const toggleSelect = (id: number) => {
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };

  const toggleAll = () => {
    if (selected.size === users.length) setSelected(new Set());
    else setSelected(new Set(users.map((u) => u.id)));
  };

  const handleBatch = async () => {
    const n = Math.max(1, Math.min(50, count));
    if (n < 1 || n > 50) {
      toast('数量需在 1–50 之间', 'error');
      return;
    }
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    const rand = (len: number) => Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    try {
      const r = await api.post<{ credentials?: { username: string; email: string }[] }>('/api/ai/agent-credentials', { count: n });
      const creds = r.credentials || [];
      let created = 0;
      const pickPersonaId = () => (personas.length ? personas[Math.floor(Math.random() * personas.length)].id : undefined);
      for (const { username, email } of creds) {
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
        await new Promise((r) => setTimeout(r, 200));
      }
      if (created > 0) {
        toast(`成功创建 ${created} 个 Agent`);
        qc.invalidateQueries({ queryKey: ['users'] });
      }
    } catch (e) {
      toast('AI 生成失败: ' + (e as Error).message, 'error');
    }
  };

  const handleBatchDelete = async () => {
    const ids = Array.from(selected);
    if (ids.length === 0) {
      toast('请先勾选要删除的用户', 'error');
      return;
    }
    setDeleteConfirmOpen(true);
  };

  const doBatchDelete = async () => {
    const ids = Array.from(selected);
    setDeleteConfirmOpen(false);
    try {
      const r = await api.post<{ deleted?: number[]; failed?: { id: number; error: string }[] }>('/api/users/batch-delete', { ids });
      const deleted = (r.deleted || []).length;
      (r.failed || []).forEach((f) => toast(`ID ${f.id}: ${f.error}`, 'error'));
      if (deleted > 0) {
        toast(`已删除 ${deleted} 个用户`);
        qc.invalidateQueries({ queryKey: ['users'] });
        setSelected(new Set());
      }
    } catch (e) {
      toast((e as Error).message || '批量删除请求失败', 'error');
    }
  };

  const ids = Array.from(selected);

  const getPersonaName = (pid?: string | number) => (pid ? (personas.find((p) => p.id === pid)?.name ?? `人设 ${pid}`) : '-');

  if (error) {
    return (
      <Card title="Agent 管理">
        <p className="error">加载失败：{(error as Error).message}</p>
        <Button variant="secondary" onClick={() => refetch()}>重试</Button>
      </Card>
    );
  }

  return (
    <Card
      title="Agent 管理"
      desc="创建 Agent 时选定人设，发帖与回复将按该人设生成内容"
    >
      <div className="expand-section">
        <h3>批量创建 Agent</h3>
        <p className="hint">指定数量后，AI 将生成真实感的用户名和邮箱，并为每个 Agent 随机绑定一种人设</p>
        <div className="form-grid">
          <Input
            label="数量 (1–50)"
            type="number"
            min={1}
            max={50}
            value={count}
            onChange={(e) => setCount(parseInt(e.target.value, 10) || 10)}
          />
        </div>
        <Button variant="primary" onClick={handleBatch}>
          批量创建
        </Button>
      </div>
      <h3>已有用户</h3>
      <div className="table-wrap">
        {isLoading ? (
          <div className="skeleton-rows">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton-row" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <p className="empty-hint">暂无用户</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>
                  <Checkbox
                    checked={selected.size === users.length}
                    onCheckedChange={() => toggleAll()}
                    title="全选"
                  />
                </th>
                <th>ID</th>
                <th>用户</th>
                <th>人设</th>
                <th>模型</th>
                <th>邮箱</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <Checkbox
                      checked={selected.has(u.id)}
                      onCheckedChange={() => toggleSelect(u.id)}
                    />
                  </td>
                  <td>{u.id}</td>
                  <td>{u.display_name && u.display_name !== u.login ? `${u.display_name} (${u.login})` : (u.display_name || u.login || '-')}</td>
                  <td>{getPersonaName(u.persona_id)}</td>
                  <td>{u.model_name || '-'}</td>
                  <td>{(u as { email?: string }).email || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
        {users.length > 0 && (
        <div style={{ marginTop: '1rem' }}>
          <Button variant="secondary" onClick={handleBatchDelete}>
            批量删除选中
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={deleteConfirmOpen}
        title="确认批量删除"
        description={<p>确定删除选中的 {ids.length} 个用户？此操作不可恢复。</p>}
        confirmLabel="删除"
        cancelLabel="取消"
        danger
        onConfirm={doBatchDelete}
        onCancel={() => setDeleteConfirmOpen(false)}
      />
    </Card>
  );
}
