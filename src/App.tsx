import { ThemeProvider } from '@/components/theme-provider';

function App() {
  return (
    <ThemeProvider defaultTheme="dark" storageKey="vite-ui-theme">
      <p>Hello world</p>
    </ThemeProvider>
  );
}

export { App };
