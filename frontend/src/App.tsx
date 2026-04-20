import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { Toaster } from 'react-hot-toast';
import { lightTheme, darkTheme } from './theme';
import { useAppStore } from './store';
import AppLayout from './components/layout/AppLayout';
import ProjectList from './pages/ProjectList';
import ProjectDashboard from './pages/ProjectDashboard';
import ModelsPage from './pages/ModelsPage';
import TestsPage from './pages/TestsPage';
import SourcesPage from './pages/SourcesPage';
import SeedsPage from './pages/SeedsPage';
import SnapshotsPage from './pages/SnapshotsPage';
import MacrosPage from './pages/MacrosPage';
import AnalysesPage from './pages/AnalysesPage';
import ExposuresPage from './pages/ExposuresPage';
import MetricsPage from './pages/MetricsPage';
import DocsPage from './pages/DocsPage';
import RunCenter from './pages/RunCenter';
import QueryConsole from './pages/QueryConsole';
import GovernancePage from './pages/GovernancePage';
import GitPage from './pages/GitPage';
import ExplorerPage from './pages/ExplorerPage';
import SettingsPage from './pages/SettingsPage';

const App: React.FC = () => {
  const { theme } = useAppStore();
  const muiTheme = theme === 'dark' ? darkTheme : lightTheme;

  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline />
      <Toaster position="bottom-right" toastOptions={{ duration: 4000 }} />
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/" element={<ProjectList />} />
          <Route path="/projects/:id" element={<ProjectDashboard />} />
          <Route path="/projects/:id/models" element={<ModelsPage />} />
          <Route path="/projects/:id/models/:modelId" element={<ModelsPage />} />
          <Route path="/projects/:id/tests" element={<TestsPage />} />
          <Route path="/projects/:id/sources" element={<SourcesPage />} />
          <Route path="/projects/:id/seeds" element={<SeedsPage />} />
          <Route path="/projects/:id/snapshots" element={<SnapshotsPage />} />
          <Route path="/projects/:id/macros" element={<MacrosPage />} />
          <Route path="/projects/:id/analyses" element={<AnalysesPage />} />
          <Route path="/projects/:id/exposures" element={<ExposuresPage />} />
          <Route path="/projects/:id/metrics" element={<MetricsPage />} />
          <Route path="/projects/:id/docs" element={<DocsPage />} />
          <Route path="/projects/:id/runs" element={<RunCenter />} />
          <Route path="/projects/:id/query" element={<QueryConsole />} />
          <Route path="/projects/:id/governance" element={<GovernancePage />} />
          <Route path="/projects/:id/git" element={<GitPage />} />
          <Route path="/projects/:id/explorer" element={<ExplorerPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </ThemeProvider>
  );
};

export default App;
