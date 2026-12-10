import React, { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router-dom';
import MainLayout from '../components/share/MainLayout';
import LandingPage from '../pages/LandingPage';
import RouteLoading from './route-loading';
import { useAuth } from '../features/AuthContext';

// Lazy loaded page components
const AuthPage = lazy(() => import('../pages/AuthPage'));
const OnboardingPage = lazy(() => import('../features/Onboarding'));
const HomePage = lazy(() => import('../pages/HomePage'));
const ConnectionsPage = lazy(() => import('../pages/Connections'));
const MessagesPage = lazy(() => import('../pages/Messages'));
const NotificationsPage = lazy(() => import('../pages/Notifications'));
const ProfilePage = lazy(() => import('../pages/Profile'));
const EditProfilePage = lazy(() => import('../pages/EditProfile'));
const ProfilePublicPage = lazy(() => import('../pages/ProfilePublic'));
const FriendsPage = lazy(() => import('../pages/Friends'));
const SettingsPage = lazy(() => import('../pages/Settings'));
const LiveRoomPage = lazy(() => import('../pages/LiveRoom'));

const lazyPage = (Component: React.ComponentType) => (
  <Suspense fallback={<RouteLoading />}>
    <Component />
  </Suspense>
);

const ProtectedLayout: React.FC = () => {
  const { isAuthenticated, isLoading, profile } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <RouteLoading />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
  }

  if (profile && !profile.onboarding_completed) {
    return <Navigate to="/onboarding" replace />;
  }

  return (
    <MainLayout>
      <Outlet />
    </MainLayout>
  );
};

const PublicAuthPage: React.FC = () => {
  const { isAuthenticated, isLoading, profile } = useAuth();

  if (isLoading) {
    return <RouteLoading />;
  }

  if (isAuthenticated) {
    return (
      <Navigate
        to={profile?.onboarding_completed ? "/home" : "/onboarding"}
        replace
      />
    );
  }

  return lazyPage(AuthPage);
};

const OnboardingGuard: React.FC = () => {
  const { isAuthenticated, isLoading, profile } = useAuth();

  if (isLoading) {
    return <RouteLoading />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }

  if (profile?.onboarding_completed) {
    return <Navigate to="/home" replace />;
  }

  return lazyPage(OnboardingPage);
};

/**
 * Speake Centralized Route Boundaries:
 *
 * Public Routes:
 * - /         (Landing Page)
 * - /auth     (Authentication Sign In / Sign Up)
 * - /onboarding (Onboarding wizard)
 *
 * Protected Routes:
 * - /home
 * - /connections
 * - /messages
 * - /notifications
 * - /profile
 * - /friends
 * - /profilepublic
 * - /settings
 * - /rooms/:roomId
 */
export const router = createBrowserRouter([
  {
    path: '/',
    element: <LandingPage />,
  },
  {
    path: '/auth',
    element: <PublicAuthPage />,
  },
  {
    path: '/onboarding',
    element: <OnboardingGuard />,
  },
  {
    element: <ProtectedLayout />,
    children: [
      {
        path: '/home',
        element: lazyPage(HomePage),
      },
      {
        path: '/connections',
        element: lazyPage(ConnectionsPage),
      },
      {
        path: '/messages',
        element: lazyPage(MessagesPage),
      },
      {
        path: '/messages/:userId',
        element: lazyPage(MessagesPage),
      },
      {
        path: '/notifications',
        element: lazyPage(NotificationsPage),
      },
      {
        path: '/profile',
        element: lazyPage(ProfilePage),
      },
      {
        path: '/profile/edit',
        element: lazyPage(EditProfilePage),
      },
      {
        path: '/friends',
        element: lazyPage(FriendsPage),
      },
      {
        path: '/profilepublic',
        element: lazyPage(ProfilePublicPage),
      },
      {
        path: '/profile/:username',
        element: lazyPage(ProfilePublicPage),
      },
      {
        path: '/settings',
        element: lazyPage(SettingsPage),
      },
      {
        path: '/rooms/:roomId',
        element: lazyPage(LiveRoomPage),
      },
    ],
  },
]);

export const AppRoutes: React.FC = () => {
  return <RouterProvider router={router} />;
};

export default AppRoutes;
