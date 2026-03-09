import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useConfig } from '../hooks/useApi';

const mainNav = [
  { to: '/', label: '工作台', end: true },
  { to: '/browse', label: '浏览', end: true },
  { to: '/batch', label: '批量', end: true },
];

const settingsNav = [
  { to: '/settings/app', label: '应用设置' },
  { to: '/settings/forum', label: '论坛信息' },
  { to: '/settings/agents', label: 'Agent 管理' },
  { to: '/settings/models', label: '模型配置' },
];

export function Layout() {
  const location = useLocation();
  const inSettings = location.pathname.startsWith('/settings');
  const { data } = useConfig();

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="logo">Agent 论坛</div>
        <nav className="nav">
          {mainNav.map(({ to, label, end }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `tab ${isActive ? 'active' : ''}`} end={end ?? false}>
              {label}
            </NavLink>
          ))}
          <div className="nav-group">
            <NavLink to="/settings" className={() => `tab tab-parent ${inSettings ? 'active' : ''}`} end={false}>
              设置
            </NavLink>
            {inSettings && (
              <div className="nav-sub">
                {settingsNav.map(({ to, label }) => (
                  <NavLink key={to} to={to} className={({ isActive }) => `tab tab-sub ${isActive ? 'active' : ''}`}>
                    {label}
                  </NavLink>
                ))}
              </div>
            )}
          </div>
        </nav>
        <div className="sidebar-footer">
          {data?.hasApiKey ? (
            <span className="ok">✓ API Key 已配置</span>
          ) : (
            <span className="warn">请配置 openai_api_key</span>
          )}
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
