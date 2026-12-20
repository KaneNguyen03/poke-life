import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { RouteObject } from 'react-router';
import { RegisterPage } from '../features/auth/RegisterPage.js';
import { SignInPage } from '../features/auth/SignInPage.js';
import { BowlBuilderPage } from '../features/bowl-builder/BowlBuilderPage.js';
import { CartPage } from '../features/cart/CartPage.js';
import { CheckoutPage } from '../features/checkout/CheckoutPage.js';
import { PayPage } from '../features/checkout/PayPage.js';
import { MenuPage } from '../features/menu/MenuPage.js';
import { OrderPage } from '../features/orders/OrderPage.js';
import { OrderPlacedPage } from '../features/orders/OrderPlacedPage.js';
import { OrdersPage } from '../features/orders/OrdersPage.js';
import { NotFoundPage, RouteErrorPage, SessionLoading } from './pages.js';
import { Shell } from './Shell.js';

const queryClient = new QueryClient();

const adminLayout = () => import('../features/admin/layout/AdminLayout.js');

export const routes: RouteObject[] = [
  {
    element: (
      <QueryClientProvider client={queryClient}>
        <Shell />
      </QueryClientProvider>
    ),
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <MenuPage /> },
      { path: 'build', element: <BowlBuilderPage /> },
      { path: 'cart', element: <CartPage /> },
      { path: 'checkout', element: <CheckoutPage /> },
      { path: 'pay/:orderId', element: <PayPage /> },
      { path: 'order-placed/:orderId', element: <OrderPlacedPage /> },
      { path: 'orders', element: <OrdersPage /> },
      { path: 'orders/:orderId', element: <OrderPage /> },
      { path: 'login', element: <SignInPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: 'admin/login', element: <SignInPage /> },
      {
        path: 'admin',
        HydrateFallback: SessionLoading,
        lazy: async () => {
          const { adminGuard, AdminLayout } = await adminLayout();
          return { loader: adminGuard, Component: AdminLayout };
        },
        children: [
          { index: true, lazy: async () => ({ Component: (await adminLayout()).AdminHomePage }) },
          {
            path: 'orders',
            lazy: async () => ({
              Component: (await import('../features/admin/orders/OrdersBoard.js')).OrdersBoard,
            }),
          },
          {
            path: 'catalog',
            lazy: async () => ({
              Component: (await import('../features/admin/catalog/CatalogPage.js')).CatalogPage,
            }),
          },
          {
            path: 'stats',
            lazy: async () => ({
              Component: (await import('../features/admin/stats/StatsPage.js')).StatsPage,
            }),
          },
          {
            path: 'chat',
            lazy: async () => ({
              Component: (await import('../features/admin/chat/ChatInbox.js')).ChatInbox,
            }),
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
