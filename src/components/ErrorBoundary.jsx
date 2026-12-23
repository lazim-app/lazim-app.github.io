import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Beklenmeyen bir hata oluştu.' };
  }
  componentDidCatch(error, info) {
    console.error('[Lazım ErrorBoundary]', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 32, maxWidth: 520, margin: '64px auto', background: '#fff', borderRadius: 20, boxShadow: '0 20px 50px rgba(0,0,0,.08)', textAlign: 'center' }}>
          <h2 style={{ marginBottom: 8 }}>Bir sorun oluştu, uygulama korundu</h2>
          <p style={{ color: '#6b7280', fontSize: 14, marginBottom: 18 }}>{this.state.message}</p>
          <button
            className="btn btn-brand"
            onClick={() => { this.setState({ hasError: false, message: '' }); window.location.reload(); }}
          >
            Sayfayı Güvenle Yenile
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
