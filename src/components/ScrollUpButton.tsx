import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

interface ScrollUpButtonProps {
  visible?: boolean;
  onClick?: () => void;
  testId?: string;
}

export function ScrollUpButton({
  visible: forcedVisible = false,
  onClick,
  testId = 'scroll-up-btn',
}: ScrollUpButtonProps) {
  const [scrolledDown, setScrolledDown] = useState(false);

  useEffect(() => {
    const check = () => {
      setScrolledDown(window.scrollY > window.innerHeight * 0.4);
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check, { passive: true });
    return () => {
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, []);

  if (!scrolledDown && !forcedVisible) return null;

  const handleClick = () => {
    if (onClick) {
      onClick();
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <button
      type="button"
      data-testid={testId}
      onClick={handleClick}
      aria-label="Scroll up to 3D view"
      className="pointer-events-auto fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-30 inline-flex items-center gap-1.5 rounded-full border border-[#0A4FB0] bg-[#03142E]/95 px-4 py-2 text-xs font-semibold text-[var(--ink)] shadow-[0_0_16px_rgba(30,144,255,0.28)] transition-colors hover:border-[#1E90FF] hover:text-white cursor-pointer"
    >
      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
      Scroll up
    </button>
  );
}
