import { Moon, Sun } from 'lucide-react';
import { useAppContext } from '@/context';

export default function ThemeToggle() {
  const { theme, setTheme } = useAppContext();
  const dark = theme === 'dark';
  const label = `Switch to ${dark ? 'light' : 'dark'} theme`;

  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      aria-label={label}
      aria-pressed={dark}
      title={label}
      className="cp-theme-toggle"
    >
      {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}
