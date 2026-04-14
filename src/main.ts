import './styles.css';
import { mountApp } from './app.ts';

const appRoot = document.querySelector<HTMLElement>('#app');

if (!appRoot) {
  throw new Error('App root was not found.');
}

const cleanup = mountApp(appRoot);

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    cleanup();
  });
}
