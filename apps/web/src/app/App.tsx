import { RouterProvider } from 'react-router/dom';
import { I18nProvider } from '../shared/i18n/i18n.js';
import { router } from './router.js';
import './theme.css';

export function App() {
  return (
    <I18nProvider>
      <RouterProvider router={router} />
    </I18nProvider>
  );
}
