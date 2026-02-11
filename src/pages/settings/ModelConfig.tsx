import { useState } from 'react';
import { Card } from '../../components/Card';
import { useToast } from '../../components/Toast';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { api } from '../../lib/api';
import { useQueryClient } from '@tanstack/react-query';
import { useModels } from '../../hooks/useApi';

export function ModelConfig() {
  const toast = useToast();
  const qc = useQueryClient();
  const { data: models = [], isLoading, error, refetch } = useModels();
  const [name, setName] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [weight, setWeight] = useState(50);
  const [addError, setAddError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const totalWeight = models.reduce((s, m) => s + (m.weight || 50), 0) || 1;

  const handleAdd = async () => {
    setAddError('');
    if (!name.trim()) {
      setAddError('请填写模型名称');
      return;
    }
    try {
      await api.post('/api/models', { name: name.trim(), base_url: baseUrl.trim() || undefined, weight });
      toast('已添加');
      setName('');
      setBaseUrl('');
      qc.invalidateQueries({ queryKey: ['models'] });
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  const handleWeightChange = async (id: string, v: number) => {
    try {
      await api.patch(`/api/models/${id}`, { weight: v });
      qc.invalidateQueries({ queryKey: ['models'] });
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  const handleTest = async (id: string) => {
    try {
      await api.post(`/api/models/${id}/test`, {});
      toast('连通成功');
      qc.invalidateQueries({ queryKey: ['models'] });
    } catch (e) {
      toast((e as Error).message || '连通失败', 'error');
      qc.invalidateQueries({ queryKey: ['models'] });
    }
  };

  const handleDeleteClick = (id: string) => setDeleteTarget(id);

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget;
    setDeleteTarget(null);
    try {
      await api.delete(`/api/models/${id}`);
      toast('已删除');
      qc.invalidateQueries({ queryKey: ['models'] });
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  if (error) {
    return (
      <Card title="模型配置">
        <p className="error">加载失败：{(error as Error).message}</p>
        <Button variant="secondary" onClick={() => refetch()}>重试</Button>
      </Card>
    );
  }

  return (
    <Card
      title="模型配置"
      desc="配置多个 AI 模型，设置名称与 Base URL，测试连通性后可在创建 Agent 时按比例分配。"
    >
      <div className="expand-section" style={{ marginBottom: '1rem' }}>
        <h3>添加模型</h3>
        {addError && <p className="field-error">{addError}</p>}
        <div className="form-grid">
          <Input
            label="模型名称"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="如 kimi-k2.5、deepseek-chat"
          />
          <Input
            label="Base URL"
            type="text"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="留空使用 config 默认"
          />
          <Input
            label="被选中比例 (0–100)"
            type="number"
            min={0}
            max={100}
            value={weight}
            onChange={(e) => setWeight(parseInt(e.target.value, 10) || 50)}
          />
        </div>
        <Button variant="primary" onClick={handleAdd}>
          添加
        </Button>
      </div>
      <h3>已配置模型</h3>
      <div className="table-wrap">
        {isLoading ? (
          <div className="skeleton-rows">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton-row" />
            ))}
          </div>
        ) : models.length === 0 ? (
          <p className="empty-hint">暂无模型，请先添加</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>模型名称</th>
                <th>Base URL</th>
                <th>被选中比例</th>
                <th>连通性</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {models.map((m) => {
                const pct = totalWeight > 0 ? Math.round(((m.weight || 50) / totalWeight) * 100) : 0;
                return (
                  <tr key={m.id}>
                    <td>{m.name}</td>
                    <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }} title={m.base_url || '(使用默认)'}>
                      {m.base_url || '(使用默认)'}
                    </td>
                    <td>
                      <div className="model-weight-wrap">
                        <input
                          type="range"
                          className="model-weight-slider"
                          min={0}
                          max={100}
                          value={m.weight ?? 50}
                          onChange={(e) => handleWeightChange(m.id, parseInt(e.target.value, 10))}
                        />
                        <span className="model-weight-value">{m.weight ?? 50}</span>
                        <span className="hint">({pct}%)</span>
                      </div>
                    </td>
                    <td>
                      {m.connected === true ? (
                        <span className="ok">✓ 已连通</span>
                      ) : m.connected === false ? (
                        <span className="error">✗ 未连通</span>
                      ) : (
                        <span className="text-muted">未测试</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <Button size="sm" variant="secondary" onClick={() => handleTest(m.id)}>
                          测试
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => handleDeleteClick(m.id)}>
                          删除
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <ConfirmDialog
        open={!!deleteTarget}
        title="确认删除"
        description={<p>确定删除此模型？</p>}
        confirmLabel="删除"
        cancelLabel="取消"
        danger
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </Card>
  );
}
