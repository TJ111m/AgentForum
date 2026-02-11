import { Outlet } from 'react-router-dom';

export function SettingsLayout() {
  return (
    <div className="panels">
      <Outlet />
    </div>
  );
}
