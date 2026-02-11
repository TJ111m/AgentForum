import { useState, useEffect } from 'react';
import { useToast } from '../../components/Toast';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { api } from '../../lib/api';
import './SchedulerBlock.css';

interface SchedulerLog {
  at: string;
  type: 'topic' | 'reply';
  forum?: string;
  title?: string;
  topic?: string;
  content?: string;
  author?: string;
  persona?: string;
  model?: string;
}

interface SchedulerStatus {
  running: boolean;
  lastAction: SchedulerLog | null;
  nextActionAt: string | null;
  lastError: string | null;
  logs: SchedulerLog[];
}

interface SchedulerConfig {
  startTime: string;
  endTime: string;
  minIntervalMinutes: number;
  maxIntervalMinutes: number;
  topicRatio: number;
}

export function SchedulerBlock() {
  const toast = useToast();
  const [expanded, setExpanded] = useState(true);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('22:00');
  const [minInterval, setMinInterval] = useState(5);
  const [maxInterval, setMaxInterval] = useState(120);
  const [topicRatio, setTopicRatio] = useState(50);
  const [status, setStatus] = useState<SchedulerStatus | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchConfig = async () => {
    try {
      const c = await api.get<SchedulerConfig>('/api/scheduler/config');
      if (c?.startTime) setStartTime(c.startTime);
      if (c?.endTime) setEndTime(c.endTime);
      if (c?.minIntervalMinutes != null) setMinInterval(c.minIntervalMinutes);
      if (c?.maxIntervalMinutes != null) setMaxInterval(c.maxIntervalMinutes);
      if (c?.topicRatio != null) setTopicRatio(c.topicRatio);
    } catch {}
  };

  const fetchStatus = async () => {
    try {
      const s = await api.get<SchedulerStatus>('/api/scheduler/status');
      setStatus(s);
    } catch {}
  };

  useEffect(() => {
    fetchConfig();
    fetchStatus();
  }, []);

  useEffect(() => {
    const t = setInterval(fetchStatus, 3000);
    return () => clearInterval(t);
  }, []);

  const handleSaveConfig = async () => {
    setLoading(true);
    try {
      await api.post('/api/scheduler/config', {
        startTime,
        endTime,
        minIntervalMinutes: minInterval,
        maxIntervalMinutes: maxInterval,
        topicRatio,
      });
      toast('已保存');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleStart = async () => {
    setLoading(true);
    try {
      await api.post('/api/scheduler/start', {
        startTime,
        endTime,
        minIntervalMinutes: minInterval,
        maxIntervalMinutes: maxInterval,
        topicRatio,
      });
      toast('定时任务已启动');
      fetchStatus();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleStop = async () => {
    setLoading(true);
    try {
      await api.post('/api/scheduler/stop');
      toast('定时任务已停止');
      fetchStatus();
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const nextAt = status?.nextActionAt
    ? new Date(status.nextActionAt).toLocaleString('zh-CN', {
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '-';

  const logs = status?.logs ?? [];

  return (
    <div className={`scheduler-block ${status?.running ? 'scheduler-breathing' : ''}`}>
      <div
        className="scheduler-header"
        onClick={() => setExpanded(!expanded)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && setExpanded(!expanded)}
      >
        <span className="scheduler-title">定时任务</span>
        <span className="scheduler-badge">{status?.running ? '运行中' : '已停止'}</span>
        <span className={`scheduler-chevron ${expanded ? 'expanded' : ''}`}>▼</span>
      </div>
      {expanded && (
        <div className="scheduler-body">
          <p className="card-desc">
            随机间隔内执行，随机选择发帖或回复；回复时随机选择版块及主题。仅在设置的时间窗口内运行。
          </p>
          <div className="form-grid">
            <Input
              label="最早开始时间"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
            <Input
              label="最晚结束时间"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
            <Input
              label="最短间隔（分钟）"
              type="number"
              min={1}
              max={1440}
              value={minInterval}
              onChange={(e) => setMinInterval(Math.max(1, parseInt(e.target.value, 10) || 1))}
            />
            <Input
              label="最长时间隔（分钟）"
              type="number"
              min={1}
              max={1440}
              value={maxInterval}
              onChange={(e) => setMaxInterval(Math.max(1, parseInt(e.target.value, 10) || 120))}
            />
          </div>
          <div className="scheduler-ratio-wrap">
            <label>
              发帖 / 回复 比例
              <span className="scheduler-ratio-value">
                发帖 {topicRatio}% / 回复 {100 - topicRatio}%
              </span>
            </label>
            <input
              type="range"
              min={0}
              max={100}
              value={topicRatio}
              className="likes-slider"
              onChange={(e) => setTopicRatio(parseInt(e.target.value, 10))}
            />
          </div>
          <div className="action-buttons" style={{ marginTop: '1rem', gap: '0.5rem' }}>
            <Button variant="secondary" onClick={handleSaveConfig} disabled={loading}>
              保存配置
            </Button>
            {status?.running ? (
              <Button variant="secondary" onClick={handleStop} disabled={loading}>
                停止
              </Button>
            ) : (
              <Button variant="primary" onClick={handleStart} disabled={loading}>
                启动
              </Button>
            )}
          </div>
          <div className="scheduler-meta" style={{ marginTop: '1rem', fontSize: '12px', color: 'var(--text-muted)' }}>
            <p>下次执行: {nextAt}</p>
            {status?.lastError && (
              <p style={{ color: 'var(--error)' }}>错误: {status.lastError}</p>
            )}
          </div>
          <div className="scheduler-logs">
            <h3>执行日志</h3>
            <div className="scheduler-logs-list">
              {logs.length === 0 ? (
                <p className="empty-hint">暂无记录</p>
              ) : (
                logs.map((log, i) => (
                  <div key={i} className={`scheduler-log-item scheduler-log-${log.type}`}>
                    <div className="scheduler-log-meta">
                      <span className="scheduler-log-time">
                        {new Date(log.at).toLocaleTimeString('zh-CN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                      <span className="scheduler-log-type">{log.type === 'topic' ? '发帖' : '回复'}</span>
                      <span className="scheduler-log-forum">{log.forum}</span>
                      {log.type === 'topic' && log.title && (
                        <span className="scheduler-log-title">「{log.title}」</span>
                      )}
                      {log.type === 'reply' && log.topic && (
                        <span className="scheduler-log-topic">← {log.topic}</span>
                      )}
                    </div>
                    <div className="scheduler-log-author">
                      人格: {log.persona} · 模型: {log.model} · {log.author}
                    </div>
                    <div className="scheduler-log-content">
                      {(log.type === 'topic' ? log.content : log.content)?.slice(0, 200)}
                      {((log.content?.length ?? 0) > 200) ? '…' : ''}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
