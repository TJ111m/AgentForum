import { Outlet } from 'react-router-dom';

export function SettingsLayout() {
  return (
    <div className="panels settings-layout">
      <div className="settings-header">
        <h1 className="settings-title">设置</h1>
        <p className="settings-subtitle">配置论坛、Agent、模型与应用行为</p>
      </div>
      <Outlet />
    </div>
  );
}
