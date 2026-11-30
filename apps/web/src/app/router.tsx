import { createBrowserRouter } from 'react-router';
import { RegisterPage } from '../features/auth/RegisterPage.js';
import { SignInPage } from '../features/auth/SignInPage.js';
import { AdminHomePage, HomePage, NotFoundPage, RouteErrorPage } from './pages.js';
import { Shell } from './Shell.js';

export const router = createBrowserRouter([
  {
    element: <Shell />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'login', element: <SignInPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: 'admin', element: <AdminHomePage /> },
      { path: 'admin/login', element: <SignInPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
