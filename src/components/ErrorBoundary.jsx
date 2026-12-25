import React from 'react';
import { isChunkLoadError, attemptChunkReload, buildCacheBustedUrl } from '../lib/chunkRecovery';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error) {
    const staleChunk = isChunkLoadError(error);
    return {
      hasError: true,
      message: staleChunk
        ? 'Yeni sürüm yayınlandı; sayfayı yenileyerek devam edebilirsiniz.'
        : (error?.message || 'Beklenmeyen bir hata oluştu.'),
    };
  }
  componentDidCatch(error, info) {
    console.error('[Lazım ErrorBoundary]', error, info);
    if (isChunkLoadError(error)) {
      attemptChunkReload();
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 32, maxWidth: 520, margin: '64px auto', background: '#fff', borderRadius: 20, boxShadow: '0 20px 50px rgba(0,0,0,.08)', textAlign: 'center' }}>
          <h2 style={{ marginBottom: 8, color: '#191922' }}>Bir sorun oluştu, uygulama korundu</h2>
          <p style={{ color: '#4A435C', fontSize: 14, marginBottom: 18 }}>{this.state.message}</p>
          <button
            className="btn btn-brand"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              if (window.location?.href && typeof window.location.replace === 'function') {
                window.location.replace(buildCacheBustedUrl(window.location.href, Date.now()));
              } else {
                window.location.reload();
              }
            }}
          >
            Sayfayı Güvenle Yenile
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
