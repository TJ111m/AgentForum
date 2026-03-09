import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './components/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { Workbench } from './pages/Workbench';
import { Browse } from './pages/Browse';
import { Batch } from './pages/Batch';
import { SettingsLayout } from './pages/SettingsLayout';
import { ForumInfo } from './pages/settings/ForumInfo';
import { AgentManage } from './pages/settings/AgentManage';
import { ModelConfig } from './pages/settings/ModelConfig';
import { AppConfig } from './pages/settings/AppConfig';

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Workbench />} />
            <Route path="/work/reply" element={<Workbench mode="reply" />} />
            <Route path="/browse" element={<Browse />} />
            <Route path="/batch" element={<Batch />} />
            <Route path="/settings" element={<SettingsLayout />}>
              <Route index element={<Navigate to="/settings/app" replace />} />
              <Route path="forum" element={<ForumInfo />} />
              <Route path="app" element={<AppConfig />} />
              <Route path="agents" element={<AgentManage />} />
              <Route path="models" element={<ModelConfig />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
        </BrowserRouter>
      </ToastProvider>
    </ErrorBoundary>
  );
}
