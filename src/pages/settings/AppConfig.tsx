import { useState, useEffect } from 'react';
import { Card } from '../../components/Card';
import { useToast } from '../../components/Toast';
import { Checkbox } from '../../components/ui/Checkbox';
import { Button } from '../../components/ui/Button';

interface AppSettings {
  idleMode?: boolean;
  minimizeToTray?: boolean;
}

const electronAPI = typeof window !== 'undefined' ? (window as unknown as { electronAPI?: { getAppSettings?: () => Promise<AppSettings>; saveAppSettings?: (s: AppSettings) => Promise<AppSettings> } }).electronAPI : undefined;

export function AppConfig() {
  const toast = useToast();
  const [idleMode, setIdleMode] = useState(true);
  const [minimizeToTray, setMinimizeToTray] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (electronAPI?.getAppSettings) {
      electronAPI.getAppSettings().then((s) => {
        setIdleMode(s?.idleMode ?? true);
        setMinimizeToTray(s?.minimizeToTray ?? true);
      }).finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const handleSave = async () => {
    if (!electronAPI?.saveAppSettings) {
      toast('仅 Electron 桌面版支持应用设置', 'error');
      return;
    }
    setSaving(true);
    try {
      await electronAPI.saveAppSettings({ idleMode, minimizeToTray });
      toast('已保存');
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!electronAPI?.getAppSettings) {
    return (
      <Card
        title="应用设置"
        desc="挂机模式、托盘等设置仅在 Electron 桌面版中可用。"
      >
        <p className="hint">当前为浏览器模式，请使用桌面版以配置挂机功能。</p>
      </Card>
    );
  }

  return (
    <Card
      title="应用设置"
      desc="配置挂机模式，关闭窗口时最小化到系统托盘，保持后台运行。"
    >
      <div className="settings-form-v2">
        <div className="setting-row">
          <Checkbox
            checked={idleMode}
            onCheckedChange={(v) => setIdleMode(v)}
            label="启用挂机模式"
            disabled={loading}
          />
          <p className="setting-hint">关闭窗口时最小化到托盘，保持服务运行</p>
        </div>
        <div className="setting-row">
          <Checkbox
            checked={minimizeToTray}
            onCheckedChange={(v) => setMinimizeToTray(v)}
            label="关闭时最小化到托盘"
            disabled={loading}
          />
          <p className="setting-hint">点击关闭按钮时隐藏到托盘而非退出</p>
        </div>
        <div className="setting-actions">
          <Button variant="primary" onClick={handleSave} disabled={saving || loading}>
            {saving ? '保存中…' : '保存设置'}
          </Button>
        </div>
      </div>
    </Card>
  );
}
