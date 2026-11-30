import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ProtectedRoute, { GuestOnly } from './components/ProtectedRoute.jsx';
import { Loader } from './components/ui.jsx';
import Home from './pages/Home.jsx';
import Learn from './pages/Learn.jsx';
import Study from './pages/Study.jsx';
import { Login, Register } from './pages/Auth.jsx';
import NotFound from './pages/NotFound.jsx';

// Code-split the heavier, less-visited pages
const Today = lazy(() => import('./pages/Today.jsx'));
const Explore = lazy(() => import('./pages/Explore.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const History = lazy(() => import('./pages/History.jsx'));
const Bookmarks = lazy(() => import('./pages/Bookmarks.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const Admin = lazy(() => import('./pages/Admin.jsx'));

export default function App() {
  return (
    <Suspense fallback={<Loader />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="learn" element={<Learn />} />
          <Route path="study/:topic" element={<Study />} />
          <Route path="today" element={<Today />} />
          <Route path="explore" element={<Explore />} />
          <Route path="settings" element={<Settings />} />

          <Route path="login" element={<GuestOnly><Login /></GuestOnly>} />
          <Route path="register" element={<GuestOnly><Register /></GuestOnly>} />

          <Route path="dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="history" element={<ProtectedRoute><History /></ProtectedRoute>} />
          <Route path="bookmarks" element={<ProtectedRoute><Bookmarks /></ProtectedRoute>} />
          <Route path="admin" element={<ProtectedRoute admin><Admin /></ProtectedRoute>} />

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
