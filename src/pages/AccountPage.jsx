import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck, LogIn, UserPlus, KeyRound, LogOut, User, CheckCircle2, AlertTriangle,
  Lock, ChevronDown, ChevronRight, ArrowLeft, ArrowRight, Eye, EyeOff, Upload, FileCheck2,
  Briefcase, Store, Compass, Smartphone, Mail, Check, Building2, BadgeCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { ILLER } from '../data/catalogData';

const ACCOUNT_ROLES = [
  {
    code: 'customer',
    title: 'Bireysel Müşteri',
    subtitle: 'Hizmet Alan & Alışveriş',
    icon: User,
    accent: '#F2542D',
    badge: 'Anında Aktif',
    sla: 'E-posta & SMS onayıyla anında kullanım',
    benefits: [
      '3B Oda Stüdyosu ve Fotoğraftan Yenile sınırsız erişim',
      'Belgeli ustalardan karşılaştırmalı teklif alma',
      '3 Aşamalı Güvenli Havuz ile korumalı ödeme',
    ],
    docs: ['E-posta & SMS doğrulaması yeterlidir'],
  },
  {
    code: 'provider',
    title: 'Doğrulanmış Hizmet Uzmanı',
    subtitle: 'Usta · Teknik Servis · Uygulamacı',
    icon: Briefcase,
    accent: '#059669',
    badge: 'Belge & Kimlik Onaylı',
    sla: 'Belgeler 24 saat içinde incelenir',
    benefits: [
      'Bölgenizdeki gerçek 3B/CAD metrajlı işlere teklif verin',
      'Doğrulanmış Uzman rozeti ile yüksek güven skoru',
      'Hakediş ödemeleri Güvenli Havuz garantisi altında',
    ],
    docs: ['T.C. Kimlik & İkametgâh', 'e-Devlet Adli Sicil Kaydı', 'Ustalık / MYK Belgesi (opsiyonel)'],
  },
  {
    code: 'seller',
    title: 'Kurumsal Mağaza & Tedarikçi',
    subtitle: 'Ürün Satıcısı · Yapı Market · Marka',
    icon: Store,
    accent: '#2563EB',
    badge: 'Kurumsal Onaylı',
    sla: 'Kurumsal evrak kontrolü 24 saat içinde tamamlanır',
    benefits: [
      'LAZIM Market ve 3B Stüdyo sepetine doğrudan ürün satışı',
      'Boya, parke, seramik ve mobilya kurumsal mağaza vitrini',
      'Otomatik sipariş takibi ve TR IBAN güvenli tahsilat',
    ],
    docs: ['Vergi Levhası & VKN', 'MERSİS / Ticaret Sicil & IBAN', 'İmza Sirküleri / Faaliyet Belgesi'],
  },
  {
    code: 'architect',
    title: 'Mimar & İç Mimarlık Ofisi',
    subtitle: 'Tasarımcı · 3B/CAD Proje Ofisi',
    icon: Compass,
    accent: '#7C3AED',
    badge: 'Mesleki Onaylı',
    sla: 'Oda sicil & belge onayı 24 saat içinde tamamlanır',
    benefits: [
      'Tasarım & proje taleplerine doğrudan mimari teklif',
      'Portfolyo vitrini ve Mesleki Onaylı Ofis rozeti',
      'Dijital sözleşme ve aşamalı proje hakediş yönetimi',
    ],
    docs: ['Vergi Levhası', 'Diploma / TMMOB Oda Sicil Belgesi', 'Portfolyo & Ofis Bilgisi'],
  },
];

const ROLE_LABELS = {
  customer: 'Bireysel Müşteri',
  provider: 'Doğrulanmış Hizmet Uzmanı',
  seller: 'Kurumsal Mağaza & Tedarikçi',
  architect: 'Mimar & İç Mimarlık Ofisi',
  admin: 'Yönetici',
};

const AUTH_PHOTO_REGISTER = 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80';
const AUTH_PHOTO_LOGIN = 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80';

function isValidTckn(raw) {
  const s = String(raw || '').replace(/\D/g, '');
  if (s.length !== 11 || s[0] === '0') return false;
  const d = s.split('').map(Number);
  const odd = d[0] + d[2] + d[4] + d[6] + d[8];
  const even = d[1] + d[3] + d[5] + d[7];
  const c10 = ((odd * 7 - even) % 10 + 10) % 10;
  const c11 = d.slice(0, 10).reduce((a, b) => a + b, 0) % 10;
  return d[9] === c10 && d[10] === c11;
}

function maskIdNumber(raw) {
  const s = String(raw || '').replace(/\D/g, '');
  if (s.length <= 4) return s;
  return `${'*'.repeat(s.length - 4)}${s.slice(-4)}`;
}

function getPasswordStrength(pw) {
  if (!pw) return { score: 0, label: '', color: '#E2E8F0' };
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 9 && /[A-ZÇĞİÖŞÜa-zçğıöşü]/.test(pw) && /\d/.test(pw)) score++;
  if (pw.length >= 10 && /[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) return { score: 1, label: 'Zayıf', color: '#EF4444' };
  if (score === 2) return { score: 2, label: 'Orta', color: '#F59E0B' };
  return { score: 3, label: 'Güçlü', color: '#10B981' };
}

function FileUploadField({ label, required, file, onSelect, hint }) {
  return (
    <label className={`lz-doc-upload ${file ? 'has-file' : ''}`}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
        <span style={{
          width: 36, height: 36, borderRadius: 10, flex: 'none', display: 'grid', placeItems: 'center',
          background: file ? '#DCFCE7' : '#FFF1EB', color: file ? '#059669' : '#F2542D',
        }}>
          {file ? <FileCheck2 size={18} /> : <Upload size={17} />}
        </span>
        <div style={{ minWidth: 0 }}>
          <strong style={{ display: 'block', fontSize: 13, color: '#0F172A' }}>
            {label} {required && <span style={{ color: '#DC2626' }}>*</span>}
          </strong>
          <small style={{ color: '#64748B', fontSize: 11.5, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {file ? `${file.name} · ${Math.max(1, Math.round(file.size / 1024))} KB` : (hint || 'PDF, JPG veya PNG yükleyin')}
          </small>
        </div>
      </div>
      <span className={`badge ${file ? 'ok' : ''}`} style={{ flex: 'none' }}>
        {file ? 'Yüklendi ✓' : 'Belge Seç'}
      </span>
      <input
        type="file"
        accept=".pdf,image/jpeg,image/png,image/webp"
        style={{ display: 'none' }}
        onChange={e => onSelect(e.target.files?.[0] || null)}
      />
    </label>
  );
}

export default function AccountPage({ defaultTab = 'login' }) {
  const { user, signIn, signUp, signOut, updatePassword, resetPassword, isSupabaseConfigured } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlMode = searchParams.get('mode');

  const initialStage = defaultTab === 'register' || urlMode === 'register' ? 'register' : 'login';
  const [stage, setStage] = useState(initialStage); // 'login' | 'register' | 'reset'
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [showPass, setShowPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const emailInputRef = useRef(null);

  // Giriş formu
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');

  // Kayıt sihirbazı: 1 (rol yok=4 temiz rol satırı, rol seçili=sadece o rolün formu), 2=SMS Doğrulama & Onay
  const [regStep, setRegStep] = useState(1);
  const [regRole, setRegRole] = useState('');

  // Ortak alanlar
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('İstanbul');
  const [district, setDistrict] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');

  // Hizmet Veren (provider) alanları
  const [tckn, setTckn] = useState('');
  const [residenceAddress, setResidenceAddress] = useState('');
  const [trade, setTrade] = useState('');
  const [yearsExp, setYearsExp] = useState('3');
  const [docCriminal, setDocCriminal] = useState(null);
  const [docResidence, setDocResidence] = useState(null);
  const [docMastery, setDocMastery] = useState(null);

  // Kurumsal Satıcı (seller) alanları
  const [companyName, setCompanyName] = useState('');
  const [taxOffice, setTaxOffice] = useState('');
  const [taxNumber, setTaxNumber] = useState('');
  const [mersisNo, setMersisNo] = useState('');
  const [companyAddress, setCompanyAddress] = useState('');
  const [iban, setIban] = useState('TR');
  const [sellerCategory, setSellerCategory] = useState('Boya & Yapı Malzemeleri');
  const [docTaxPlate, setDocTaxPlate] = useState(null);
  const [docSignature, setDocSignature] = useState(null);

  // Tasarımcı / Mimar (architect) alanları
  const [chamberNo, setChamberNo] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [docDiploma, setDocDiploma] = useState(null);

  // Adım 4: SMS / E-posta Doğrulama & Yasal Onay
  const [smsCodeSent, setSmsCodeSent] = useState('');
  const [smsInput, setSmsInput] = useState('');
  const [smsVerified, setSmsVerified] = useState(false);
  const [kvkkAccepted, setKvkkAccepted] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  // Şifre sıfırlama / değiştirme
  const [resetEmail, setResetEmail] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newPass2, setNewPass2] = useState('');

  useEffect(() => {
    setNotice(null);
    if (defaultTab === 'register' || urlMode === 'register') {
      setStage('register');
    } else if (urlMode === 'login' || defaultTab === 'login') {
      setStage('login');
    }
  }, [defaultTab, urlMode]);

  const isRealUser = Boolean(user && !user.isDemo && !String(user.id || '').startsWith('demo-'));
  const selectedRoleMeta = ACCOUNT_ROLES.find(r => r.code === regRole) || null;
  const pwStrength = useMemo(() => getPasswordStrength(password), [password]);

  const stepperItems = useMemo(() => ([
    {
      id: 1,
      title: 'Hesap Türü & Bilgiler',
      desc: selectedRoleMeta ? `${selectedRoleMeta.title} formu` : 'Kutudan hesap türünü seçin',
    },
    {
      id: 2,
      title: 'Doğrulama & Onay',
      desc: '6 haneli SMS kodu, KVKK ve aktivasyon',
    },
  ]), [selectedRoleMeta]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setNotice(null);
    setBusy(true);
    try {
      const res = await signIn({ email: loginEmail, password: loginPass });
      if (res?.error) {
        setNotice({ type: 'err', text: res.error.message || 'Giriş yapılamadı. E-posta ve şifrenizi kontrol edin.' });
      } else {
        setNotice({ type: 'ok', text: 'Giriş başarılı! Hesabınız yüklendi.' });
        setLoginPass('');
      }
    } finally {
      setBusy(false);
    }
  };

  const validateStep2 = () => {
    if (fullName.trim().length < 3) return 'Lütfen geçerli bir Ad Soyad girin.';
    if (username.trim().length < 3 || !/^[a-zA-Z0-9._-]+$/.test(username.trim())) {
      return 'Kullanıcı adı en az 3 karakter olmalı ve yalnızca harf, rakam, nokta veya alt çizgi içermelidir.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Geçerli bir e-posta adresi girin.';
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) return 'Geçerli bir cep telefonu numarası girin (örn. 05XX XXX XX XX).';
    if (password.length < 6) return 'Şifre en az 6 karakter olmalıdır.';
    if (password !== password2) return 'Girilen şifreler birbiriyle eşleşmiyor.';
    return null;
  };

  const validateStep3 = () => {
    if (regRole === 'customer') return null;
    if (regRole === 'provider') {
      if (!isValidTckn(tckn)) return 'Lütfen geçerli 11 haneli T.C. Kimlik Numaranızı girin.';
      if (residenceAddress.trim().length < 10) return 'Lütfen açık ikametgâh adresinizi girin.';
      if (trade.trim().length < 2) return 'Lütfen uzmanlık alanınızı belirtin.';
      if (!docCriminal) return 'e-Devlet Adli Sicil Kaydı belgesi zorunludur.';
      if (!docResidence) return 'İkametgâh (Yerleşim Yeri) belgesi zorunludur.';
      return null;
    }
    if (regRole === 'seller') {
      if (companyName.trim().length < 2) return 'Ticari ünvan / mağaza adı zorunludur.';
      if (taxOffice.trim().length < 2) return 'Vergi dairesi zorunludur.';
      const taxDigits = taxNumber.replace(/\D/g, '');
      if (taxDigits.length !== 10 && taxDigits.length !== 11) return 'Vergi No 10 hane (veya şahıs şirketi için 11 hane TCKN) olmalıdır.';
      if (companyAddress.trim().length < 10) return 'İşletme açık adresi zorunludur.';
      const cleanIban = iban.replace(/\s+/g, '').toUpperCase();
      if (!/^TR\d{24}$/.test(cleanIban)) return 'Ödeme IBAN numarası TR ile başlayan 26 karakter olmalıdır.';
      if (!docTaxPlate) return 'Vergi Levhası belgesi zorunludur.';
      if (!docSignature) return 'İmza Sirküleri / Faaliyet Belgesi zorunludur.';
      return null;
    }
    if (regRole === 'architect') {
      if (companyName.trim().length < 2) return 'Mimarlık / İç Mimarlık ofis adı zorunludur.';
      if (chamberNo.trim().length < 3) return 'TMMOB / Oda Sicil No veya diploma kayıt numarası zorunludur.';
      if (taxOffice.trim().length < 2 || taxNumber.replace(/\D/g, '').length < 10) return 'Vergi dairesi ve geçerli vergi numarası zorunludur.';
      if (companyAddress.trim().length < 8) return 'Ofis adresi zorunludur.';
      if (!docTaxPlate) return 'Vergi Levhası belgesi zorunludur.';
      if (!docDiploma) return 'Diploma veya Oda Kayıt Belgesi zorunludur.';
      return null;
    }
    return null;
  };

  const goNextStep = () => {
    setNotice(null);
    if (regStep === 1) {
      if (!regRole) { setNotice({ type: 'err', text: 'Lütfen önce Hesap Türü kutusuna tıklayıp üyelik türünüzü seçin.' }); return; }
      const errBase = validateStep2();
      if (errBase) { setNotice({ type: 'err', text: errBase }); return; }
      const errPro = validateStep3();
      if (errPro) { setNotice({ type: 'err', text: errPro }); return; }
      setRegStep(2);
    }
  };

  const goPrevStep = () => {
    setNotice(null);
    if (regStep > 1) setRegStep(1);
  };

  const sendSmsVerification = () => {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setSmsCodeSent(code);
    setSmsVerified(false);
    setNotice({
      type: 'ok',
      text: `${phone} numarasına 6 haneli doğrulama kodu oluşturuldu. (Test doğrulama kodu: ${code})`,
    });
  };

  const verifySmsCode = () => {
    if (!smsCodeSent) {
      setNotice({ type: 'err', text: 'Önce "Doğrulama Kodu Gönder" butonuna tıklayın.' });
      return;
    }
    if (smsInput.trim() === smsCodeSent) {
      setSmsVerified(true);
      setNotice({ type: 'ok', text: 'Cep telefonu numaranız başarıyla doğrulandı.' });
    } else {
      setNotice({ type: 'err', text: 'Girdiğiniz 6 haneli doğrulama kodu eşleşmiyor.' });
    }
  };

  const handleCompleteRegister = async (e) => {
    e.preventDefault();
    setNotice(null);
    if (!smsVerified) {
      setNotice({ type: 'err', text: 'Devam etmek için önce cep telefonu doğrulama kodunu onaylayın.' });
      return;
    }
    if (!kvkkAccepted || !termsAccepted) {
      setNotice({ type: 'err', text: 'KVKK Aydınlatma Metni ve Kullanıcı Sözleşmesi onayı zorunludur.' });
      return;
    }

    const fileMeta = (f) => (f ? { name: f.name, size: f.size, type: f.type } : null);
    const onboardingMeta = {
      accountType: regRole,
      smsVerified: true,
      kvkkAcceptedAt: new Date().toISOString(),
      ...(regRole === 'provider' ? {
        tcknMasked: maskIdNumber(tckn),
        residenceAddress: residenceAddress.trim(),
        documents: {
          criminalRecord: fileMeta(docCriminal),
          residence: fileMeta(docResidence),
          mastery: fileMeta(docMastery),
        },
      } : {}),
      ...(regRole === 'seller' ? {
        taxOffice: taxOffice.trim(),
        taxNumberMasked: maskIdNumber(taxNumber),
        mersisNo: mersisNo.trim(),
        companyAddress: companyAddress.trim(),
        ibanMasked: `${iban.replace(/\s+/g, '').slice(0, 6)}...${iban.replace(/\s+/g, '').slice(-4)}`,
        sellerCategory,
        documents: {
          taxPlate: fileMeta(docTaxPlate),
          signatureCircular: fileMeta(docSignature),
        },
      } : {}),
      ...(regRole === 'architect' ? {
        chamberNo: chamberNo.trim(),
        taxOffice: taxOffice.trim(),
        taxNumberMasked: maskIdNumber(taxNumber),
        officeAddress: companyAddress.trim(),
        portfolioUrl: portfolioUrl.trim(),
        documents: {
          taxPlate: fileMeta(docTaxPlate),
          diplomaOrChamber: fileMeta(docDiploma),
        },
      } : {}),
    };

    setBusy(true);
    try {
      const res = await signUp({
        email,
        password,
        full_name: fullName,
        username,
        phone,
        role: regRole,
        city,
        district,
        trade: regRole === 'seller' ? sellerCategory : regRole === 'architect' ? (trade || 'Mimar / İç Mimar') : trade,
        company_name: companyName,
        years_exp: yearsExp,
        onboardingMeta,
      });

      if (res?.error) {
        setNotice({ type: 'err', text: res.error.message || 'Kayıt işlemi tamamlanamadı.' });
      } else if (res?.needsEmailConfirm) {
        setNotice({
          type: 'ok',
          text: 'Kayıt ve telefon doğrulaması tamamlandı! E-posta kutunuza gelen doğrulama bağlantısını onayladıktan sonra giriş yapabilirsiniz.',
        });
        setStage('login');
        setLoginEmail(email);
      } else {
        setNotice({
          type: 'ok',
          text: res?.roleRequestNote
            ? `Hoş geldiniz! ${res.roleRequestNote}`
            : 'Hesabınız başarıyla oluşturuldu ve oturumunuz açıldı!',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setNotice(null);
    setBusy(true);
    try {
      const res = await resetPassword(resetEmail);
      if (res?.error) {
        setNotice({ type: 'err', text: res.error.message || 'Şifre sıfırlama bağlantısı gönderilemedi.' });
      } else {
        setNotice({ type: 'ok', text: 'Şifre sıfırlama bağlantısı e-posta adresinize gönderildi.' });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setNotice(null);
    if (newPass.length < 6) {
      setNotice({ type: 'err', text: 'Yeni şifre en az 6 karakter olmalıdır.' });
      return;
    }
    if (newPass !== newPass2) {
      setNotice({ type: 'err', text: 'Girilen yeni şifreler birbiriyle eşleşmiyor.' });
      return;
    }
    setBusy(true);
    try {
      const res = await updatePassword(newPass);
      if (res?.error) {
        setNotice({ type: 'err', text: res.error.message || 'Şifre güncellenemedi.' });
      } else {
        setNotice({ type: 'ok', text: 'Şifreniz başarıyla güncellendi.' });
        setNewPass('');
        setNewPass2('');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await signOut();
      setStage('login');
      setNotice({ type: 'ok', text: 'Güvenli çıkış yapıldı.' });
    } finally {
      setBusy(false);
    }
  };

  // --- AKTİF GERÇEK KULLANICI GÖRÜNÜMÜ ---
  if (isRealUser) {
    return (
      <div>
        <div className="page-head">
          <div>
            <h1>Hesap &amp; Güvenlik Ayarları</h1>
            <p>Oturum durumunuzu, şifre güvenliğinizi ve hesap tercihlerinizi yönetin.</p>
          </div>
          <Link to="/profil" className="btn btn-sm"><User size={15} /> Profilim</Link>
        </div>

        {notice && (
          <div className={`auth-banner ${notice.type}`} role="status">
            {notice.type === 'ok' ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}
            <span>{notice.text}</span>
          </div>
        )}

        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
              <div>
                <span className="badge ok"><ShieldCheck size={13} /> Doğrulanmış Supabase Oturumu</span>
                <h2 style={{ margin: '8px 0 4px', fontSize: 20 }}>{user.full_name || 'Kullanıcı'}</h2>
                <div style={{ fontSize: 13, color: 'var(--ink-2)' }}>{user.email}</div>
              </div>
              <span className="badge brand">{ROLE_LABELS[user.role] || user.role}</span>
            </div>

            <div style={{ padding: 12, borderRadius: 12, background: '#FAF8F4', border: '1px solid var(--line)', fontSize: 13, display: 'grid', gap: 6 }}>
              <div><strong>Hesap Kimliği:</strong> <span style={{ fontFamily: 'var(--mono)' }}>…{String(user.id).slice(-8)}</span></div>
              <div><strong>Konum:</strong> {user.district ? `${user.district}, ` : ''}{user.city || 'Belirtilmedi'}</div>
              <div><strong>Doğrulama:</strong> {user.verified ? 'Doğrulanmış Profesyonel Hesap' : 'Standart Hesap'}</div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-brand btn-sm" onClick={() => navigate('/profil')}>
                <User size={14} /> Profil &amp; Rollerimi Yönet
              </button>
              <button type="button" className="btn btn-sm" disabled={busy} onClick={handleSignOut} style={{ color: '#B91C1C', borderColor: '#FECACA' }}>
                <LogOut size={14} /> Güvenli Çıkış Yap
              </button>
            </div>
          </div>

          <div className="card">
            <h3 style={{ margin: '0 0 12px', fontSize: 17, display: 'flex', alignItems: 'center', gap: 7 }}>
              <Lock size={16} color="#F2542D" /> Şifre Güncelle
            </h3>
            <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="field">
                <label>Yeni Şifre</label>
                <input type="password" minLength={6} required placeholder="En az 6 karakter" value={newPass} onChange={e => setNewPass(e.target.value)} />
              </div>
              <div className="field">
                <label>Yeni Şifre (Tekrar)</label>
                <input type="password" minLength={6} required placeholder="Yeni şifreyi tekrar yazın" value={newPass2} onChange={e => setNewPass2(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-dark btn-sm" disabled={busy} style={{ alignSelf: 'flex-start' }}>
                <KeyRound size={14} /> Şifreyi Güncelle
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const handleOAuthLogin = async (provider) => {
    setNotice(null);
    if (!supabase || !isSupabaseConfigured) {
      setNotice({
        type: 'err',
        text: `${provider === 'apple' ? 'Apple' : 'Google'} ile giriş için Supabase bağlantısı ve sağlayıcı ayarları aktif edilmelidir.`,
      });
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: window.location.origin },
      });
      if (error) {
        setNotice({
          type: 'err',
          text: `${provider === 'apple' ? 'Apple' : 'Google'} ile giriş şu an aktif değil. E-posta ile devam edebilirsiniz.`,
        });
      }
    } catch {
      setNotice({
        type: 'err',
        text: `${provider === 'apple' ? 'Apple' : 'Google'} ile giriş başlatılamadı. E-posta ile devam edebilirsiniz.`,
      });
    } finally {
      setBusy(false);
    }
  };

  // --- YENİ BEYAZ & AÇIK LİLA LAZIM GİRİŞ / KAYIT EKRANI ---
  const isWideCard = stage === 'register' && Boolean(selectedRoleMeta);
  return (
    <div className="lz-auth-page">
      {/* Sol üst ve sağ alt akışkan lila ışık dalgaları */}
      <svg className="lz-auth-wave lz-auth-wave-tl" viewBox="0 0 420 260" fill="none" aria-hidden="true" preserveAspectRatio="none">
        <defs>
          <linearGradient id="lzAuthWaveTl1" x1="0" y1="0" x2="360" y2="220" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#A855F7" stopOpacity="0.42" />
            <stop offset="55%" stopColor="#C084FC" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#F3E8FF" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="lzAuthWaveTl2" x1="0" y1="140" x2="320" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#9333EA" stopOpacity="0.30" />
            <stop offset="100%" stopColor="#E9D5FF" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M-20,0 L340,0 C250,95 135,145 -20,210 Z" fill="url(#lzAuthWaveTl1)" />
        <path d="M-20,120 C110,95 190,45 270,-10" stroke="url(#lzAuthWaveTl2)" strokeWidth="2.4" />
      </svg>

      <svg className="lz-auth-wave lz-auth-wave-br" viewBox="0 0 420 260" fill="none" aria-hidden="true" preserveAspectRatio="none">
        <defs>
          <linearGradient id="lzAuthWaveBr1" x1="420" y1="260" x2="80" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#9333EA" stopOpacity="0.40" />
            <stop offset="52%" stopColor="#C084FC" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#F3E8FF" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="lzAuthWaveBr2" x1="120" y1="260" x2="430" y2="80" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#A855F7" stopOpacity="0" />
            <stop offset="55%" stopColor="#9333EA" stopOpacity="0.46" />
            <stop offset="100%" stopColor="#D8B4FE" stopOpacity="0.36" />
          </linearGradient>
        </defs>
        <path d="M440,260 L120,260 C235,190 320,140 440,55 Z" fill="url(#lzAuthWaveBr1)" />
        <path d="M165,265 C270,198 345,152 438,95" stroke="url(#lzAuthWaveBr2)" strokeWidth="2.2" />
      </svg>

      <div className="lz-auth-inner">
        {/* Üstte orijinal 3B mor kurdele + koyu mor Lazım logosu */}
        <div className="lz-auth-logo-wrap">
          <img
            src={`${import.meta.env.BASE_URL}assets/lazim-logo-light.png`}
            alt="Lazım"
            className="lz-auth-logo"
            draggable={false}
          />
        </div>

        {/* Buzlu beyaz-lila giriş / kayıt kartı */}
        <section className={`lz-auth-card ${isWideCard ? 'is-wide' : ''}`}>
          {stage !== 'reset' && (
            <div className="lz-auth-tabs" role="tablist" aria-label="Hesap işlemi">
              <button
                type="button"
                role="tab"
                aria-selected={stage === 'login'}
                className={stage === 'login' ? 'on' : ''}
                onClick={() => { setStage('login'); setNotice(null); }}
              >
                Giriş Yap
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={stage === 'register'}
                className={stage === 'register' ? 'on' : ''}
                onClick={() => { setStage('register'); setRegStep(1); setNotice(null); }}
              >
                Hesap Oluştur
              </button>
            </div>
          )}

          {notice && (
            <div className={`auth-banner ${notice.type}`} role="status" style={{ margin: 0 }}>
              {notice.type === 'ok' ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}
              <span>{notice.text}</span>
            </div>
          )}

          {!isSupabaseConfigured && (
            <div className="auth-banner err" style={{ margin: 0 }}>
              <AlertTriangle size={17} />
              <span>Supabase bağlantısı yapılandırılmamış görünüyor; şu an yalnızca yerel demo modu aktiftir.</span>
            </div>
          )}

          {/* --- GİRİŞ YAP --- */}
          {stage === 'login' && (
            <div className="lz-auth-login-body">
              <form onSubmit={handleLogin} className="lz-auth-form">
                <div className="lz-auth-input-wrap">
                  <Mail size={18} className="lz-auth-input-ic" />
                  <input
                    ref={emailInputRef}
                    type="email"
                    required
                    className="lz-auth-input"
                    placeholder="E-posta adresi"
                    value={loginEmail}
                    onChange={e => setLoginEmail(e.target.value)}
                  />
                </div>

                <div className="lz-auth-input-wrap">
                  <Lock size={18} className="lz-auth-input-ic" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    className="lz-auth-input"
                    placeholder="Şifre"
                    value={loginPass}
                    onChange={e => setLoginPass(e.target.value)}
                    style={{ paddingRight: 44 }}
                  />
                  <button
                    type="button"
                    className="lz-auth-eye"
                    onClick={() => setShowPass(v => !v)}
                    aria-label="Şifreyi göster/gizle"
                  >
                    {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>

                <div className="lz-auth-meta-row">
                  <label className="lz-auth-remember">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={e => setRememberMe(e.target.checked)}
                    />
                    <span>Beni hatırla</span>
                  </label>
                  <button
                    type="button"
                    className="lz-auth-forgot"
                    onClick={() => { setStage('reset'); setResetEmail(loginEmail); setNotice(null); }}
                  >
                    Şifremi unuttum?
                  </button>
                </div>

                <button type="submit" className="lz-auth-submit" disabled={busy}>
                  <span>{busy ? 'Giriş yapılıyor…' : 'Giriş Yap'}</span>
                  {!busy && <ArrowRight size={18} />}
                </button>
              </form>

              <div className="lz-auth-divider">
                <i />
                <span>veya</span>
                <i />
              </div>

              <div className="lz-auth-socials">
                <button
                  type="button"
                  className="lz-auth-social-btn"
                  aria-label="Apple ile giriş yap"
                  onClick={() => handleOAuthLogin('apple')}
                  disabled={busy}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="#111111" aria-hidden="true">
                    <path d="M16.365 1.43c0 1.14-.46 2.2-1.2 2.98-.77.82-2.04 1.45-3.11 1.36-.14-1.1.4-2.25 1.12-3 .78-.82 2.11-1.42 3.19-1.34zM20.5 17.16c-.56 1.28-.83 1.85-1.55 2.97-1.01 1.56-2.43 3.5-4.19 3.52-1.56.02-1.96-1.02-4.08-1.01-2.12.01-2.56 1.03-4.12 1.01-1.76-.02-3.11-1.77-4.12-3.33-2.82-4.35-3.12-9.45-1.38-12.16 1.24-1.92 3.19-3.04 5.03-3.04 1.87 0 3.04 1.03 4.59 1.03 1.5 0 2.41-1.03 4.57-1.03 1.63 0 3.36.89 4.59 2.42-4.04 2.22-3.38 8.01.66 9.62z" />
                  </svg>
                </button>
                <button
                  type="button"
                  className="lz-auth-social-btn"
                  aria-label="Google ile giriş yap"
                  onClick={() => handleOAuthLogin('google')}
                  disabled={busy}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                    <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                  </svg>
                </button>
                <button
                  type="button"
                  className="lz-auth-social-btn"
                  aria-label="E-posta ile devam et"
                  onClick={() => emailInputRef.current?.focus()}
                  disabled={busy}
                >
                  <Mail size={20} color="#1A0B33" />
                </button>
              </div>
            </div>
          )}

          {/* --- ŞİFRE SIFIRLAMA --- */}
          {stage === 'reset' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, width: '100%' }}>
              <button type="button" className="btn btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => { setStage('login'); setNotice(null); }}>
                <ArrowLeft size={14} /> Giriş Ekranına Dön
              </button>
              <div className="lz-lux-center-head">
                <h1>Şifrenizi Sıfırlayın</h1>
                <p>Kayıtlı e-posta adresinize güvenli şifre yenileme bağlantısı gönderelim.</p>
              </div>
              <form onSubmit={handleReset} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="lz-auth-input-wrap">
                  <Mail size={18} className="lz-auth-input-ic" />
                  <input type="email" required autoFocus className="lz-auth-input" placeholder="ornek@eposta.com" value={resetEmail} onChange={e => setResetEmail(e.target.value)} />
                </div>
                <button type="submit" className="lz-auth-submit" disabled={busy}>
                  <KeyRound size={16} /> <span>Sıfırlama Bağlantısı Gönder</span>
                </button>
              </form>
            </div>
          )}

          {/* --- KAYIT OL: ADIM 1A — SADE 4'LÜ ROL LİSTESİ --- */}
          {stage === 'register' && regStep === 1 && !selectedRoleMeta && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, width: '100%' }}>
              <div className="lz-lux-center-head">
                <h1>Hesap Oluştur</h1>
                <p>Size en uygun rolü seçerek kaydolun</p>
              </div>

              <div className="lz-clean-role-list">
                {ACCOUNT_ROLES.map((r) => {
                  const Icon = r.icon;
                  return (
                    <button
                      key={r.code}
                      type="button"
                      className="lz-clean-role-row"
                      onClick={() => {
                        setRegRole(r.code);
                        setNotice(null);
                      }}
                    >
                      <span className="lz-clean-role-ic">
                        <Icon size={19} color="#7C3AED" />
                      </span>
                      <span className="lz-clean-role-text">
                        <strong>{r.title}</strong>
                        <small>{r.subtitle}</small>
                      </span>
                      <ChevronRight size={18} color="#7E6B9B" style={{ flex: 'none' }} />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* --- KAYIT OL: ADIM 1B — YALNIZCA SEÇİLİ HESAP TÜRÜNÜN TEMİZ KAYIT FORMU --- */}
          {stage === 'register' && regStep === 1 && selectedRoleMeta && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => { setRegRole(''); setNotice(null); }}
                >
                  <ArrowLeft size={14} /> Hesap Türünü Değiştir
                </button>
                <span className="badge brand">{selectedRoleMeta.title} · {selectedRoleMeta.badge}</span>
              </div>

              <div className="lz-role-req-strip">
                {selectedRoleMeta.docs.map((d) => (
                  <span key={d} className="lz-role-req-chip">
                    <Check size={12} color="#B08250" /> {d}
                  </span>
                ))}
              </div>

              {/* TEMEL BİLGİLER */}
              <div className="lz-form-sec">
                <div className="lz-form-sec-head">Kimlik &amp; İletişim Bilgileri</div>
                <div className="grid-2" style={{ gap: 12 }}>
                  <div className="field">
                    <label>Ad Soyad *</label>
                    <input type="text" required autoFocus placeholder="Örn: Oğuz Uzun" value={fullName} onChange={e => setFullName(e.target.value)} />
                  </div>
                  <div className="field">
                    <label>Kullanıcı Adı *</label>
                    <input type="text" required placeholder="oguz.uzun" value={username} onChange={e => setUsername(e.target.value)} />
                  </div>
                </div>
                <div className="grid-2" style={{ gap: 12 }}>
                  <div className="field">
                    <label>E-posta Adresi *</label>
                    <input type="email" required placeholder="ornek@eposta.com" value={email} onChange={e => setEmail(e.target.value)} />
                  </div>
                  <div className="field">
                    <label>Cep Telefonu (SMS Doğrulaması) *</label>
                    <input type="tel" required placeholder="05XX XXX XX XX" value={phone} onChange={e => setPhone(e.target.value)} />
                  </div>
                </div>
                <div className="grid-2" style={{ gap: 12 }}>
                  <div className="field">
                    <label>Şehir *</label>
                    <select value={city} onChange={e => setCity(e.target.value)}>
                      {ILLER.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label>İlçe</label>
                    <input type="text" placeholder="Örn: Kadıköy" value={district} onChange={e => setDistrict(e.target.value)} />
                  </div>
                </div>
                <div className="grid-2" style={{ gap: 12 }}>
                  <div className="field">
                    <label>Şifre (En az 6 karakter) *</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        type={showPass ? 'text' : 'password'}
                        minLength={6}
                        required
                        placeholder="••••••••"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        style={{ width: '100%', paddingRight: 38 }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass(v => !v)}
                        aria-label="Şifreyi göster/gizle"
                        style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'none', cursor: 'pointer', color: '#64748B' }}
                      >
                        {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                    {password && (
                      <div className="lz-pw-meter">
                        <div className="lz-pw-bars">
                          {[1, 2, 3].map((lvl) => (
                            <span key={lvl} style={{ background: pwStrength.score >= lvl ? pwStrength.color : '#E2E8F0' }} />
                          ))}
                        </div>
                        <span className="lz-pw-label" style={{ color: pwStrength.color }}>{pwStrength.label}</span>
                      </div>
                    )}
                  </div>
                  <div className="field">
                    <label>Şifre (Tekrar) *</label>
                    <input
                      type={showPass ? 'text' : 'password'}
                      minLength={6}
                      required
                      placeholder="••••••••"
                      value={password2}
                      onChange={e => setPassword2(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* HİZMET UZMANI ÖZEL BİLGİLER & BELGELER */}
              {selectedRoleMeta.code === 'provider' && (
                <div className="lz-form-sec">
                  <div className="lz-form-sec-head">Uzman Kimlik &amp; Resmi Belgeler</div>
                  <div className="grid-2" style={{ gap: 12 }}>
                    <div className="field">
                      <label>T.C. Kimlik Numarası (11 Hane) *</label>
                      <input type="text" maxLength={11} placeholder="11 haneli TCKN" value={tckn} onChange={e => setTckn(e.target.value.replace(/\D/g, ''))} />
                    </div>
                    <div className="field">
                      <label>Uzmanlık Alanı *</label>
                      <input type="text" placeholder="Örn: Boya & Badana, Elektrik, Tesisat" value={trade} onChange={e => setTrade(e.target.value)} />
                    </div>
                  </div>
                  <div className="grid-2" style={{ gap: 12 }}>
                    <div className="field">
                      <label>Deneyim Yılı (0–70)</label>
                      <input type="number" min={0} max={70} value={yearsExp} onChange={e => setYearsExp(e.target.value)} />
                    </div>
                    <div className="field">
                      <label>Firma / Atölye Adı (Opsiyonel)</label>
                      <input type="text" placeholder="Varsa işletme adı" value={companyName} onChange={e => setCompanyName(e.target.value)} />
                    </div>
                  </div>
                  <div className="field">
                    <label>Açık İkametgâh Adresi *</label>
                    <textarea rows={2} placeholder="Mahalle, sokak, bina no, ilçe / il" value={residenceAddress} onChange={e => setResidenceAddress(e.target.value)} />
                  </div>
                  <FileUploadField label="e-Devlet Adli Sicil Kaydı" required file={docCriminal} onSelect={setDocCriminal} hint="Barkodlu e-Devlet PDF veya net fotoğraf" />
                  <FileUploadField label="İkametgâh (Yerleşim Yeri) Belgesi" required file={docResidence} onSelect={setDocResidence} hint="e-Devlet Yerleşim Yeri Belgesi (PDF / JPG)" />
                  <FileUploadField label="Ustalık / MYK Mesleki Yeterlilik Belgesi" file={docMastery} onSelect={setDocMastery} hint="Opsiyonel — profilinizde doğrulanmış uzman rozeti kazandırır" />
                </div>
              )}

              {/* KURUMSAL MAĞAZA ÖZEL BİLGİLER & BELGELER */}
              {selectedRoleMeta.code === 'seller' && (
                <div className="lz-form-sec">
                  <div className="lz-form-sec-head">Şirket, Vergi &amp; Kurumsal Evraklar</div>
                  <div className="grid-2" style={{ gap: 12 }}>
                    <div className="field">
                      <label>Şirket / Mağaza Ticari Ünvanı *</label>
                      <input type="text" placeholder="Örn: Uzun Yapı Malzemeleri A.Ş." value={companyName} onChange={e => setCompanyName(e.target.value)} />
                    </div>
                    <div className="field">
                      <label>Ana Ürün Kategorisi *</label>
                      <select value={sellerCategory} onChange={e => setSellerCategory(e.target.value)}>
                        <option>Boya &amp; Yapı Malzemeleri</option>
                        <option>Parke, Seramik &amp; Zemin</option>
                        <option>Mobilya &amp; Dekorasyon</option>
                        <option>Aydınlatma &amp; Elektrik</option>
                        <option>Tesisat, Armatür &amp; Hırdavat</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid-2" style={{ gap: 12 }}>
                    <div className="field">
                      <label>Vergi Dairesi *</label>
                      <input type="text" placeholder="Örn: Kadıköy Vergi Dairesi" value={taxOffice} onChange={e => setTaxOffice(e.target.value)} />
                    </div>
                    <div className="field">
                      <label>Vergi Kimlik No (10 veya 11 Hane) *</label>
                      <input type="text" maxLength={11} placeholder="VKN veya şahıs TCKN" value={taxNumber} onChange={e => setTaxNumber(e.target.value.replace(/\D/g, ''))} />
                    </div>
                  </div>
                  <div className="grid-2" style={{ gap: 12 }}>
                    <div className="field">
                      <label>MERSİS / Ticaret Sicil No</label>
                      <input type="text" placeholder="Opsiyonel (Şirketler için)" value={mersisNo} onChange={e => setMersisNo(e.target.value)} />
                    </div>
                    <div className="field">
                      <label>Ödeme Hesabı (TR IBAN — 26 Karakter) *</label>
                      <input type="text" maxLength={32} placeholder="TR00 0000 0000 0000 0000 0000 00" value={iban} onChange={e => setIban(e.target.value.toUpperCase())} />
                    </div>
                  </div>
                  <div className="field">
                    <label>İşletme / Depo Açık Adresi *</label>
                    <textarea rows={2} placeholder="Fatura ve kargo çıkış adresi" value={companyAddress} onChange={e => setCompanyAddress(e.target.value)} />
                  </div>
                  <FileUploadField label="Güncel Vergi Levhası" required file={docTaxPlate} onSelect={setDocTaxPlate} hint="GİB barkodlu PDF veya net görsel" />
                  <FileUploadField label="İmza Sirküleri / Oda Faaliyet Belgesi" required file={docSignature} onSelect={setDocSignature} hint="Yetkili doğrulaması için zorunlu" />
                </div>
              )}

              {/* MİMARLIK OFİSİ ÖZEL BİLGİLER & BELGELER */}
              {selectedRoleMeta.code === 'architect' && (
                <div className="lz-form-sec">
                  <div className="lz-form-sec-head">Ofis, Oda Sicil &amp; Mesleki Evraklar</div>
                  <div className="grid-2" style={{ gap: 12 }}>
                    <div className="field">
                      <label>Ofis / Tasarım Stüdyosu Adı *</label>
                      <input type="text" placeholder="Örn: Oğuz Uzun Mimarlık" value={companyName} onChange={e => setCompanyName(e.target.value)} />
                    </div>
                    <div className="field">
                      <label>TMMOB / İçmimarlar Odası Sicil No *</label>
                      <input type="text" placeholder="Örn: MO-34512" value={chamberNo} onChange={e => setChamberNo(e.target.value)} />
                    </div>
                  </div>
                  <div className="grid-2" style={{ gap: 12 }}>
                    <div className="field">
                      <label>Vergi Dairesi *</label>
                      <input type="text" placeholder="Örn: Beşiktaş V.D." value={taxOffice} onChange={e => setTaxOffice(e.target.value)} />
                    </div>
                    <div className="field">
                      <label>Vergi Numarası *</label>
                      <input type="text" maxLength={11} placeholder="10 veya 11 hane" value={taxNumber} onChange={e => setTaxNumber(e.target.value.replace(/\D/g, ''))} />
                    </div>
                  </div>
                  <div className="grid-2" style={{ gap: 12 }}>
                    <div className="field">
                      <label>Uzmanlık Alanı</label>
                      <input type="text" placeholder="Örn: Konut İç Mimarisi, 3B Görselleştirme" value={trade} onChange={e => setTrade(e.target.value)} />
                    </div>
                    <div className="field">
                      <label>Portfolyo / Web Sitesi URL</label>
                      <input type="url" placeholder="https://..." value={portfolioUrl} onChange={e => setPortfolioUrl(e.target.value)} />
                    </div>
                  </div>
                  <div className="field">
                    <label>Ofis Açık Adresi *</label>
                    <textarea rows={2} placeholder="Ofis adresi" value={companyAddress} onChange={e => setCompanyAddress(e.target.value)} />
                  </div>
                  <FileUploadField label="Güncel Vergi Levhası" required file={docTaxPlate} onSelect={setDocTaxPlate} hint="GİB barkodlu Vergi Levhası" />
                  <FileUploadField label="Diploma veya Oda Kayıt Belgesi" required file={docDiploma} onSelect={setDocDiploma} hint="TMMOB / İçmimarlar Odası veya mezuniyet belgesi" />
                </div>
              )}

              <button type="button" className="lz-btn-gold" onClick={goNextStep} style={{ width: '100%', padding: '13px 22px', borderRadius: 12 }}>
                SMS Doğrulama &amp; Onay Adımına Geç <ChevronRight size={16} />
              </button>
            </div>
          )}

          {/* --- KAYIT OL: ADIM 2 — SMS DOĞRULAMA & YASAL ONAY --- */}
          {stage === 'register' && regStep === 2 && (
            <form onSubmit={handleCompleteRegister} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="lz-auth-heading">
                <h1>Son Adım: Güvenlik Doğrulaması</h1>
                <p><strong>{selectedRoleMeta?.title}</strong> başvurunuz için cep telefonunuzu doğrulayıp yasal onayları tamamlayın.</p>
              </div>

              <div className={`lz-verify-card ${smsVerified ? 'verified' : ''}`}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                    <span style={{
                      width: 38, height: 38, borderRadius: 11, display: 'grid', placeItems: 'center',
                      background: smsVerified ? '#DCFCE7' : '#FFF1EB', color: smsVerified ? '#059669' : '#F2542D',
                    }}>
                      <Smartphone size={18} />
                    </span>
                    <div>
                      <strong style={{ display: 'block', fontSize: 14, color: '#0F172A' }}>1. Cep Telefonu SMS Doğrulaması</strong>
                      <small style={{ color: '#64748B', fontSize: 12.5 }}>{phone}</small>
                    </div>
                  </div>
                  {smsVerified ? (
                    <span className="badge ok"><CheckCircle2 size={13} /> Doğrulandı</span>
                  ) : (
                    <button type="button" className="btn btn-sm btn-dark" onClick={sendSmsVerification}>
                      {smsCodeSent ? 'Kodu Yeniden Gönder' : 'Doğrulama Kodu Gönder'}
                    </button>
                  )}
                </div>

                {!smsVerified && smsCodeSent && (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      type="text"
                      maxLength={6}
                      placeholder="6 haneli kod"
                      value={smsInput}
                      onChange={e => setSmsInput(e.target.value.replace(/\D/g, ''))}
                      style={{
                        flex: 1, padding: '10px 14px', borderRadius: 10, border: '1.5px solid #CBD5E1',
                        fontSize: 16, letterSpacing: '.24em', fontWeight: 800, fontFamily: 'var(--mono)', textAlign: 'center',
                      }}
                    />
                    <button type="button" className="btn btn-ok" onClick={verifySmsCode}>Kodu Onayla</button>
                  </div>
                )}
              </div>

              <div className="lz-verify-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                  <span style={{
                    width: 38, height: 38, borderRadius: 11, display: 'grid', placeItems: 'center',
                    background: '#EFF6FF', color: '#2563EB', flex: 'none',
                  }}>
                    <Mail size={18} />
                  </span>
                  <div>
                    <strong style={{ display: 'block', fontSize: 14, color: '#0F172A' }}>2. E-posta Doğrulaması ({email})</strong>
                    <small style={{ color: '#64748B', fontSize: 12.5 }}>
                      Kaydı tamamladığınızda Supabase güvenlik bağlantısı e-posta kutunuza otomatik iletilir.
                    </small>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <label className="lz-legal-row">
                  <input type="checkbox" checked={kvkkAccepted} onChange={e => setKvkkAccepted(e.target.checked)} style={{ marginTop: 2 }} />
                  <span><strong>KVKK Aydınlatma Metni</strong>’ni okudum; kimlik ve belge bilgilerimin yalnızca hesap güvenliği ve doğrulama amacıyla işlenmesini onaylıyorum.</span>
                </label>
                <label className="lz-legal-row">
                  <input type="checkbox" checked={termsAccepted} onChange={e => setTermsAccepted(e.target.checked)} style={{ marginTop: 2 }} />
                  <span><strong>LAZIM Kullanıcı Sözleşmesi</strong> ve 3 Aşamalı Güvenli Havuz kurallarını kabul ediyorum.</span>
                </label>
              </div>

              <div className="lz-auth-footer">
                <button type="button" className="btn btn-sm" onClick={goPrevStep}>
                  <ArrowLeft size={14} /> Bilgileri Düzenle
                </button>
                <button
                  type="submit"
                  className="lz-auth-submit"
                  disabled={busy || !smsVerified || !kvkkAccepted || !termsAccepted}
                  style={{ width: 'auto', padding: '12px 24px', fontSize: 14.5 }}
                >
                  <CheckCircle2 size={16} /> <span>{busy ? 'Hesap oluşturuluyor…' : 'Üyeliği Tamamla'}</span>
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Kart altı yönlendirme satırı */}
        <div className="lz-auth-bottom">
          {stage === 'login' ? (
            <div className="lz-auth-bottom-cta">
              <span>Hesabın yok mu?</span>
              <button type="button" onClick={() => { setStage('register'); setRegStep(1); setNotice(null); }}>
                Hemen oluştur <ArrowRight size={15} />
              </button>
            </div>
          ) : (
            <div className="lz-auth-bottom-cta">
              <span>Zaten hesabın var mı?</span>
              <button type="button" onClick={() => { setStage('login'); setNotice(null); }}>
                Giriş yap <ArrowRight size={15} />
              </button>
            </div>
          )}
          <Link to="/" className="lz-auth-guest-link">
            Misafir olarak keşfet
          </Link>
        </div>
      </div>
    </div>
  );
}
