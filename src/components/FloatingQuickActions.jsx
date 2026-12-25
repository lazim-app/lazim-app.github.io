import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MessageSquare, Sparkles } from 'lucide-react';

export default function FloatingQuickActions() {
  const { pathname } = useLocation();
  const isMessages = pathname.startsWith('/mesajlar');
  const isAi = pathname.startsWith('/lazim-ai');

  return (
    <div className="lz-fab-stack" role="region" aria-label="Hızlı iletişim ve asistan">
      <Link
        to="/mesajlar"
        className={`lz-fab-btn is-msg ${isMessages ? 'active' : ''}`}
        aria-label="Mesajlar"
      >
        <MessageSquare size={17} strokeWidth={2.2} aria-hidden="true" />
        <span>Mesajlar</span>
      </Link>
      <Link
        to="/lazim-ai"
        className={`lz-fab-btn is-ai ${isAi ? 'active' : ''}`}
        aria-label="Lazım AI"
      >
        <Sparkles size={17} strokeWidth={2.2} aria-hidden="true" />
        <span>Lazım AI</span>
      </Link>
    </div>
  );
}
