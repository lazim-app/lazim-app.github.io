import React, { useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';

export default function ProjectChatPanel({ messages, currentUserId, onSend }) {
  const [text, setText] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    const ok = await onSend(text);
    if (ok) setText('');
  };

  return (
    <div className="card">
      <h3 style={{ margin: '0 0 10px', fontSize: 16.5, display: 'flex', alignItems: 'center', gap: 7 }}>
        <MessageSquare size={17} color="#F2542D" /> Proje Sohbeti ({messages.length})
      </h3>
      <div className="chat-box">
        {messages.map(m => (
          <div key={m.id} className={`msg-bubble ${m.sender_id === currentUserId ? 'me' : ''}`}>
            <small>{m.sender_id === currentUserId ? 'Sen' : (m.sender_name || 'Kullanıcı')}</small>
            {m.body}
          </div>
        ))}
        {!messages.length && <div style={{ fontSize: 13, color: 'var(--ink-3)', textAlign: 'center', padding: 14 }}>Henüz mesaj yok. İlk mesajı gönderin.</div>}
      </div>
      <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 8 }}>
        <input
          style={{ flex: 1, padding: '10px 12px', borderRadius: 11, border: '1px solid #D8D1C5', fontSize: 13.5 }}
          placeholder="Keşif saati, malzeme veya CAD ölçüsü hakkında yazın..."
          value={text}
          onChange={e => setText(e.target.value)}
        />
        <button type="submit" className="btn btn-brand btn-sm"><Send size={14} /> Gönder</button>
      </form>
    </div>
  );
}
