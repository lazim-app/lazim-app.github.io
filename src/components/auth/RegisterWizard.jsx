import React, { useMemo, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Check, CheckCircle2, Compass, Eye, EyeOff,
  FileCheck2, Hammer, HardHat, Home, Lock, Mail, MapPin, Phone,
  Paintbrush, Plug, Sofa, Trees, Upload, User, Wrench, Droplets,
  Building2, Refrigerator, LayoutGrid, X, Image as ImageIcon, FileText,
} from 'lucide-react';
import { ILLER } from '../../data/catalogData';
import { isValidEmail, isValidUsername, normalizeUsername } from '../../services/authIdentifier';

export const REG_ROLES = [
  {
    code: 'customer',
    title: 'Hizmet Alan',
    desc: 'İhtiyacınız olan hizmet veya ürünler için teklif alın, alışveriş yapın, projelerinizi yönetin.',
    icon: Home,
    steps: ['Bilgiler', 'Adres', 'İlgi Alanları'],
    doneTitle: 'Hizmet Alan Hesabınız Oluşturuldu!',
    doneDesc: 'Artık hizmet alabilir, teklif isteyebilir ve alışveriş yapabilirsiniz.',
  },
  {
    code: 'provider',
    title: 'Hizmet Veren',
    desc: 'Usta, firma veya hizmet sağlayıcı olarak projelere teklif verin.',
    icon: HardHat,
    steps: ['Bilgiler', 'Hizmet', 'Belgeler', 'Tamam'],
    doneTitle: 'Hizmet Veren Hesabınız Oluşturuldu!',
    doneDesc: 'Belgeleriniz incelemeye alındı. Onaylandığında hizmet vermeye başlayabilirsiniz.',
  },
  {
    code: 'architect',
    title: 'Tasarımcı',
    desc: 'Mimar, iç mimar veya tasarımcı olarak projeler oluşturun.',
    icon: Compass,
    steps: ['Bilgiler', 'Uzmanlık', 'Belgeler', 'Tamam'],
    doneTitle: 'Tasarımcı Hesabınız Oluşturuldu!',
    doneDesc: 'Belgeleriniz incelemeye alındı. Onaylandığında projelerinizi paylaşmaya başlayabilirsiniz.',
  },
];

const CUSTOMER_INTERESTS = [
  { id: 'Ev Tadilatı', label: 'Ev Tadilatı', icon: Hammer },
  { id: 'İç Mekan Tasarımı', label: 'İç Mekan Tasarımı', icon: Compass },
  { id: 'Mobilya & Dekorasyon', label: 'Mobilya & Dekorasyon', icon: Sofa },
  { id: 'Beyaz Eşya', label: 'Beyaz Eşya', icon: Refrigerator },
  { id: 'Yapı & İnşaat', label: 'Yapı & İnşaat', icon: Building2 },
  { id: 'Bahçe & Peyzaj', label: 'Bahçe & Peyzaj', icon: Trees },
];

const PROVIDER_CATEGORIES = [
  { id: 'Tadilat & Onarım', label: 'Tadilat & Onarım', icon: Wrench },
  { id: 'Elektrik', label: 'Elektrik', icon: Plug },
  { id: 'Su Tesisatı', label: 'Su Tesisatı', icon: Droplets },
  { id: 'Boya & Dekorasyon', label: 'Boya & Dekorasyon', icon: Paintbrush },
  { id: 'Mobilya Montajı', label: 'Mobilya Montajı', icon: Sofa },
  { id: 'Diğer', label: 'Diğer', icon: LayoutGrid },
];

const DESIGNER_TITLES = [
  'Mimar',
  'İç Mimar',
  'Tasarımcı',
  'Peyzaj Mimarı',
  '3B Tasarımcı',
];

const DESIGNER_AREAS = [
  'Konut',
  'Ofis',
  'Ticari Alan',
  'Peyzaj',
  'Ürün Tasarımı',
  'Diğer',
];

const EXPERIENCE_OPTIONS = [
  '0 - 1 Yıl',
  '1 - 3 Yıl',
  '3 - 5 Yıl',
  '5 - 10 Yıl',
  '10+ Yıl',
];

const EDUCATION_OPTIONS = [
  'Lisans (Üniversite)',
  'Yüksek Lisans',
  'Doktora',
  'Ön Lisans',
  'Diğer',
];

const PROVIDER_REQUIRED_DOCS = [
  { key: 'idDoc', title: 'Kimlik Belgesi', sub: '(Ön ve arka yüz)', required: true },
  { key: 'criminal', title: 'Adli Sicil Kaydı', sub: '(E-Devlet\'ten alınabilir)', required: true },
  { key: 'residence', title: 'İkametgah Belgesi', sub: '(Güncel, barkodlu)', required: true },
  { key: 'mastery', title: 'Mesleki Yeterlilik / Ustalık Belgesi', sub: '(MYK, Kalfalık, Ustalık vb.)', required: true },
];

const PROVIDER_EXTRA_DOCS = [
  { key: 'taxPlate', label: 'Vergi Levhası', sub: '(Firma için)', icon: FileText },
  { key: 'sgk', label: 'SGK / Oda Kaydı', sub: '', icon: FileCheck2 },
  { key: 'otherDoc', label: 'Diğer Belge', sub: '', icon: Upload },
];

const DESIGNER_REQUIRED_DOCS = [
  { key: 'idDoc', title: 'Kimlik Belgesi', sub: '(Ön ve arka yüz)', required: true },
  { key: 'criminal', title: 'Adli Sicil Kaydı', sub: '(E-Devlet\'ten alınabilir)', required: true },
  { key: 'residence', title: 'İkametgah Belgesi', sub: '(Güncel, barkodlu)', required: true },
  { key: 'diploma', title: 'Diploma / Mezuniyet Belgesi', sub: '(Üniversite diploması)', required: true },
  { key: 'chamber', title: 'Oda Kaydı', sub: '(Mimarlar Odası vb.)', required: true },
];

function RegStepper({ steps, current }) {
  return (
    <div className="lz-reg-stepper" aria-label={`Adım ${current} / ${steps.length}`}>
      {steps.map((label, idx) => {
        const num = idx + 1;
        const isDone = num < current;
        const isActive = num === current;
        return (
          <React.Fragment key={label}>
            <div className={`lz-reg-step ${isDone ? 'is-done' : ''} ${isActive ? 'is-active' : ''}`}>
              <span className="lz-reg-step-dot">
                {isDone ? <Check size={13} strokeWidth={3} /> : num}
              </span>
              <span className="lz-reg-step-lbl">{label}</span>
            </div>
            {idx < steps.length - 1 && (
              <span className={`lz-reg-step-line ${isDone ? 'is-done' : ''}`} aria-hidden="true" />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

function DocUploadRow({ doc, file, onSelect }) {
  return (
    <label className={`lz-reg-doc-row ${file ? 'has-file' : ''}`}>
      <div className="lz-reg-doc-info">
        <strong>{doc.title}</strong>
        <small>{file ? `${file.name} · ${Math.max(1, Math.round(file.size / 1024))} KB` : doc.sub}</small>
        {doc.required && (
          <span className={`lz-reg-doc-req ${file ? 'ok' : ''}`}>
            {file ? 'Yüklendi ✓' : 'Zorunlu'}
          </span>
        )}
      </div>
      <span className={`lz-reg-doc-btn ${file ? 'ok' : ''}`} aria-hidden="true">
        {file ? <Check size={17} /> : <Upload size={17} />}
      </span>
      <input
        type="file"
        accept=".pdf,image/jpeg,image/png,image/webp"
        style={{ display: 'none' }}
        onChange={(e) => onSelect(e.target.files?.[0] || null)}
      />
    </label>
  );
}

export default function RegisterWizard({ signUp, busy, setBusy, setNotice, onDoneNavigate, onStepChange }) {
  const [role, setRole] = useState('customer');
  const [step, setStep] = useState(0); // 0=rol seçimi, 1..N=form adımları
  const [done, setDone] = useState(false);
  const [needsConfirm, setNeedsConfirm] = useState(false);

  // Ortak alanlar
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showPass2, setShowPass2] = useState(false);
  const [city, setCity] = useState('İstanbul');
  const [district, setDistrict] = useState('');
  const [address, setAddress] = useState('');
  const [termsOk, setTermsOk] = useState(true);

  // Hizmet Alan
  const [interests, setInterests] = useState(['Ev Tadilatı']);

  // Hizmet Veren
  const [providerType, setProviderType] = useState('individual'); // 'individual' | 'company'
  const [companyName, setCompanyName] = useState('');
  const [categories, setCategories] = useState(['Tadilat & Onarım']);
  const [experience, setExperience] = useState('');
  const [serviceRegion, setServiceRegion] = useState('İstanbul');
  const [providerBio, setProviderBio] = useState('');

  // Tasarımcı
  const [designerTitle, setDesignerTitle] = useState('Mimar');
  const [education, setEducation] = useState('');
  const [workAreas, setWorkAreas] = useState(['Konut']);
  const [designerBio, setDesignerBio] = useState('');
  const [portfolioItems, setPortfolioItems] = useState([]);

  // Belgeler
  const [docs, setDocs] = useState({});

  const roleMeta = useMemo(() => REG_ROLES.find((r) => r.code === role) || REG_ROLES[0], [role]);
  const RoleIcon = roleMeta.icon;

  const setStepSync = (next) => {
    setStep(next);
    onStepChange?.(next, done);
    setNotice?.(null);
  };

  const toggleMulti = (list, setList, value) => {
    setList(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  const setDoc = (key, file) => {
    setDocs((prev) => ({ ...prev, [key]: file }));
  };

  const handlePortfolioAdd = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const mapped = files.slice(0, Math.max(0, 6 - portfolioItems.length)).map((f) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: f.name,
      isImage: f.type.startsWith('image/'),
      url: f.type.startsWith('image/') ? URL.createObjectURL(f) : '',
      file: f,
    }));
    setPortfolioItems((prev) => [...prev, ...mapped]);
    e.target.value = '';
  };

  const removePortfolioItem = (id) => {
    setPortfolioItems((prev) => {
      const target = prev.find((it) => it.id === id);
      if (target?.url) {
        try { URL.revokeObjectURL(target.url); } catch {}
      }
      return prev.filter((it) => it.id !== id);
    });
  };

  const validateStep1 = () => {
    if (fullName.trim().length < 3) return 'Lütfen geçerli bir Ad Soyad girin.';
    const cleanUser = normalizeUsername(username);
    const cleanEmail = email.trim();
    if (!cleanUser && !cleanEmail) {
      return 'Lütfen bir Kullanıcı Adı veya E-posta adresi girin.';
    }
    if (cleanUser && !isValidUsername(cleanUser)) {
      return 'Kullanıcı adı 3–24 karakter olmalı; yalnızca küçük harf, rakam, nokta, tire veya alt çizgi içerebilir.';
    }
    if (cleanEmail && !isValidEmail(cleanEmail)) {
      return 'Geçerli bir e-posta adresi girin.';
    }
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) return 'Geçerli bir cep telefonu numarası girin (5XX XXX XX XX).';
    if (password.length < 6) return 'Şifre en az 6 karakter olmalıdır.';
    if (password !== password2) return 'Girilen şifreler birbiriyle eşleşmiyor.';
    if (role === 'provider' && providerType === 'company' && companyName.trim().length < 2) {
      return 'Lütfen firma / şirket adını girin.';
    }
    return null;
  };

  const validateStep2 = () => {
    if (role === 'customer') {
      if (!city) return 'Lütfen il seçin.';
      if (district.trim().length < 2) return 'Lütfen ilçe girin.';
      return null;
    }
    if (role === 'provider') {
      if (!categories.length) return 'Lütfen en az bir hizmet kategorisi seçin.';
      if (!experience) return 'Lütfen deneyim sürenizi seçin.';
      return null;
    }
    if (role === 'architect') {
      if (!designerTitle) return 'Lütfen unvan / uzmanlık seçin.';
      if (!education) return 'Lütfen eğitim durumunuzu seçin.';
      if (!experience) return 'Lütfen deneyim sürenizi seçin.';
      if (!workAreas.length) return 'Lütfen en az bir çalışma alanı seçin.';
      return null;
    }
    return null;
  };

  const validateStep3 = () => {
    if (role === 'provider') {
      const missing = PROVIDER_REQUIRED_DOCS.find((d) => d.required && !docs[d.key]);
      if (missing) return `Lütfen "${missing.title}" belgesini yükleyin.`;
    }
    if (role === 'architect') {
      const missing = DESIGNER_REQUIRED_DOCS.find((d) => d.required && !docs[d.key]);
      if (missing) return `Lütfen "${missing.title}" belgesini yükleyin.`;
    }
    return null;
  };

  const handleNext = () => {
    setNotice?.(null);
    if (step === 0) {
      setStepSync(1);
      return;
    }
    if (step === 1) {
      const err = validateStep1();
      if (err) { setNotice?.({ type: 'err', text: err }); return; }
      setStepSync(2);
      return;
    }
    if (step === 2) {
      const err = validateStep2();
      if (err) { setNotice?.({ type: 'err', text: err }); return; }
      setStepSync(3);
      return;
    }
    if (step === 3 && role !== 'customer') {
      const err = validateStep3();
      if (err) { setNotice?.({ type: 'err', text: err }); return; }
      setStepSync(4);
    }
  };

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    setNotice?.(null);
    if (role === 'customer' && !interests.length) {
      setNotice?.({ type: 'err', text: 'Lütfen en az bir ilgi alanı seçin.' });
      return;
    }
    if (!termsOk) {
      setNotice?.({ type: 'err', text: 'Devam etmek için KVKK ve kullanıcı sözleşmesini onaylayın.' });
      return;
    }
    setBusy(true);
    try {
      const yearsNum = parseInt(String(experience || '0').replace(/\D/g, ''), 10) || 0;
      const cleanPhone = `+90 ${phone.replace(/\D/g, '').slice(-10)}`;
      const res = await signUp({
        email: email.trim(),
        username: normalizeUsername(username),
        password,
        full_name: fullName.trim(),
        role,
        phone: cleanPhone,
        city: role === 'provider' ? serviceRegion : city,
        district: district.trim(),
        trade: role === 'provider' ? categories.join(', ') : role === 'architect' ? designerTitle : '',
        company_name: role === 'provider' && providerType === 'company' ? companyName.trim() : '',
        bio: role === 'provider' ? providerBio.trim() : role === 'architect' ? designerBio.trim() : address.trim(),
        years_exp: yearsNum,
      });
      if (res?.error) {
        setNotice?.({ type: 'err', text: res.error.message || 'Kayıt tamamlanamadı. Bilgilerinizi kontrol edin.' });
      } else {
        setNeedsConfirm(Boolean(res?.needsEmailConfirm));
        setDone(true);
        onStepChange?.(step, true);
      }
    } finally {
      setBusy(false);
    }
  };

  // --- BAŞARI EKRANI ---
  if (done) {
    return (
      <div className="lz-reg-done">
        <div className="lz-reg-done-ic">
          <RoleIcon size={50} strokeWidth={1.7} />
          <span className="lz-reg-done-check" aria-hidden="true">
            <Check size={20} strokeWidth={3} />
          </span>
        </div>
        <h2>{roleMeta.doneTitle}</h2>
        <p>
          {needsConfirm
            ? 'Hesabınız oluşturuldu. Diğer cihazlardan giriş yapabilmek için e-posta kutunuza gelen onay bağlantısına tıklamanız gerekir.'
            : roleMeta.doneDesc}
        </p>
        <button
          type="button"
          className="lz-auth-submit"
          onClick={() => {
            if (typeof document !== 'undefined') {
              try { document.activeElement?.blur?.(); } catch {}
              document.body.classList.remove('lz-kb-open');
            }
            onDoneNavigate();
          }}
        >
          <span>Uygulamaya Git</span>
          <ArrowRight size={18} />
        </button>
      </div>
    );
  }

  // --- ADIM 0: 3'LÜ HESAP TÜRÜ SEÇİMİ ---
  if (step === 0) {
    return (
      <div className="lz-reg-body">
        <div className="lz-reg-intro">
          <h2>Hesap Oluştur</h2>
          <p>Devam etmek için hesabınızın türünü seçin.</p>
        </div>

        <div className="lz-reg-role-cards" role="radiogroup" aria-label="Hesap Türü">
          {REG_ROLES.map((r) => {
            const Icon = r.icon;
            const active = role === r.code;
            return (
              <button
                key={r.code}
                type="button"
                role="radio"
                aria-checked={active}
                className={`lz-reg-role-card ${active ? 'active' : ''}`}
                onClick={() => setRole(r.code)}
              >
                <span className="lz-reg-role-ic">
                  <Icon size={24} strokeWidth={1.8} />
                </span>
                <span className="lz-reg-role-copy">
                  <strong>{r.title}</strong>
                  <small>{r.desc}</small>
                </span>
                <span className={`lz-reg-radio ${active ? 'on' : ''}`} aria-hidden="true">
                  {active && <i />}
                </span>
              </button>
            );
          })}
        </div>

        <button type="button" className="lz-auth-submit" onClick={handleNext}>
          <span>Devam Et</span>
          <ArrowRight size={18} />
        </button>
      </div>
    );
  }

  // --- ADIM BAŞLIĞI ---
  const stepTitle = (() => {
    if (role === 'customer') {
      if (step === 1) return 'Hizmet Alan Kişisel Bilgiler';
      if (step === 2) return 'Hizmet Alan Adres Bilgileri';
      return 'Hizmet Alan İlgi Alanları';
    }
    if (role === 'provider') {
      if (step === 1) return 'Hizmet Veren Temel Bilgiler';
      if (step === 2) return 'Hizmet Veren Hizmet Bilgileri';
      if (step === 3) return 'Hizmet Veren Gerekli Belgeler';
      return 'Ek Bilgiler';
    }
    if (step === 1) return 'Tasarımcı Kişisel Bilgiler';
    if (step === 2) return 'Tasarımcı Uzmanlık Bilgileri';
    if (step === 3) return 'Tasarımcı Gerekli Belgeler';
    return 'Tasarımcı Portfolyo Bilgileri';
  })();

  const isFinalStep = (role === 'customer' && step === 3) || (role !== 'customer' && step === 4);

  return (
    <form className="lz-reg-body" onSubmit={isFinalStep ? handleSubmit : (e) => { e.preventDefault(); handleNext(); }}>
      <div className="lz-reg-head">
        <button
          type="button"
          className="lz-reg-back"
          aria-label="Önceki adım"
          onClick={() => setStepSync(Math.max(0, step - 1))}
        >
          <ArrowLeft size={20} />
        </button>
        <h2>{stepTitle}</h2>
        <span style={{ width: 32 }} aria-hidden="true" />
      </div>

      <RegStepper steps={roleMeta.steps} current={step} />

      {/* ADIM 1: KİŞİSEL / TEMEL BİLGİLER (TÜM ROLLER) */}
      {step === 1 && (
        <div className="lz-reg-fields">
          {role === 'provider' && (
            <div className="lz-reg-field-block">
              <span className="lz-reg-label">Hesap Türü</span>
              <div className="lz-reg-seg">
                <button
                  type="button"
                  className={providerType === 'individual' ? 'on' : ''}
                  onClick={() => setProviderType('individual')}
                >
                  Bireysel Usta
                </button>
                <button
                  type="button"
                  className={providerType === 'company' ? 'on' : ''}
                  onClick={() => setProviderType('company')}
                >
                  Firma / Şirket
                </button>
              </div>
            </div>
          )}

          {role === 'provider' && providerType === 'company' && (
            <div className="lz-auth-input-wrap">
              <Building2 size={17} className="lz-auth-input-ic" />
              <input
                type="text"
                className="lz-auth-input"
                placeholder="Firma / Şirket Adı"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
              />
            </div>
          )}

          <div className="lz-auth-input-wrap">
            <User size={17} className="lz-auth-input-ic" />
            <input
              type="text"
              className="lz-auth-input"
              placeholder="Ad Soyad"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>

          <div className="lz-auth-input-wrap">
            <span className="lz-auth-input-ic" style={{ fontWeight: 800, fontSize: 15 }}>@</span>
            <input
              type="text"
              autoCapitalize="none"
              autoCorrect="off"
              className="lz-auth-input"
              placeholder="Kullanıcı Adı (örn. furkan_35)"
              value={username}
              onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
            />
          </div>

          <div className="lz-auth-input-wrap">
            <Mail size={17} className="lz-auth-input-ic" />
            <input
              type="email"
              className="lz-auth-input"
              placeholder="E-posta Adresi (Kullanıcı adı varsa opsiyonel)"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="lz-reg-phone-wrap">
            <span className="lz-reg-phone-code">
              <Phone size={15} /> +90
            </span>
            <input
              type="tel"
              className="lz-reg-phone-input"
              placeholder="(5XX) XXX XX XX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          <div className="lz-auth-input-wrap">
            <Lock size={17} className="lz-auth-input-ic" />
            <input
              type={showPass ? 'text' : 'password'}
              className="lz-auth-input"
              placeholder="Şifre"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{ paddingRight: 44 }}
            />
            <button type="button" className="lz-auth-eye" onClick={() => setShowPass((v) => !v)} aria-label="Şifreyi göster/gizle">
              {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>

          <div className="lz-auth-input-wrap">
            <Lock size={17} className="lz-auth-input-ic" />
            <input
              type={showPass2 ? 'text' : 'password'}
              className="lz-auth-input"
              placeholder="Şifre Tekrarı"
              value={password2}
              onChange={(e) => setPassword2(e.target.value)}
              style={{ paddingRight: 44 }}
            />
            <button type="button" className="lz-auth-eye" onClick={() => setShowPass2((v) => !v)} aria-label="Şifre tekrarını göster/gizle">
              {showPass2 ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>
      )}

      {/* HİZMET ALAN — ADIM 2: ADRES */}
      {role === 'customer' && step === 2 && (
        <div className="lz-reg-fields">
          <div className="lz-auth-input-wrap">
            <MapPin size={17} className="lz-auth-input-ic" />
            <select className="lz-auth-input lz-reg-select" value={city} onChange={(e) => setCity(e.target.value)}>
              <option value="">İl Seçin</option>
              {ILLER.map((il) => <option key={il} value={il}>{il}</option>)}
            </select>
          </div>

          <div className="lz-auth-input-wrap">
            <MapPin size={17} className="lz-auth-input-ic" />
            <input
              type="text"
              className="lz-auth-input"
              placeholder="İlçe Seçin / Yazın"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
            />
          </div>

          <div className="lz-auth-input-wrap">
            <Home size={17} className="lz-auth-input-ic" />
            <input
              type="text"
              className="lz-auth-input"
              placeholder="Açık Adres (Opsiyonel)"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>
        </div>
      )}

      {/* HİZMET ALAN — ADIM 3: İLGİ ALANLARI */}
      {role === 'customer' && step === 3 && (
        <div className="lz-reg-fields">
          <span className="lz-reg-hint">İlgi alanlarınızı seçin (Birden fazla seçilebilir).</span>
          <div className="lz-reg-tile-grid">
            {CUSTOMER_INTERESTS.map((item) => {
              const Icon = item.icon;
              const on = interests.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`lz-reg-tile ${on ? 'on' : ''}`}
                  onClick={() => toggleMulti(interests, setInterests, item.id)}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                  {on && <i className="lz-reg-tile-chk"><Check size={11} strokeWidth={3} /></i>}
                </button>
              );
            })}
          </div>
          <label className="lz-reg-consent">
            <input type="checkbox" checked={termsOk} onChange={(e) => setTermsOk(e.target.checked)} />
            <span>KVKK Aydınlatma Metni ve Kullanıcı Sözleşmesi&apos;ni onaylıyorum.</span>
          </label>
        </div>
      )}

      {/* HİZMET VEREN — ADIM 2: HİZMET BİLGİLERİ */}
      {role === 'provider' && step === 2 && (
        <div className="lz-reg-fields">
          <span className="lz-reg-label">Hizmet Kategorileri <small>(Birden fazla seçilebilir)</small></span>
          <div className="lz-reg-tile-grid">
            {PROVIDER_CATEGORIES.map((item) => {
              const Icon = item.icon;
              const on = categories.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`lz-reg-tile ${on ? 'on' : ''}`}
                  onClick={() => toggleMulti(categories, setCategories, item.id)}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                  {on && <i className="lz-reg-tile-chk"><Check size={11} strokeWidth={3} /></i>}
                </button>
              );
            })}
          </div>

          <div className="lz-reg-field-block">
            <span className="lz-reg-label">Deneyim Süresi</span>
            <select className="lz-auth-input lz-reg-select plain" value={experience} onChange={(e) => setExperience(e.target.value)}>
              <option value="">Seçin</option>
              {EXPERIENCE_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
            </select>
          </div>

          <div className="lz-reg-field-block">
            <span className="lz-reg-label">Hizmet Verilen Bölgeler</span>
            <select className="lz-auth-input lz-reg-select plain" value={serviceRegion} onChange={(e) => setServiceRegion(e.target.value)}>
              <option value="">İl Seçin</option>
              {ILLER.map((il) => <option key={il} value={il}>{il}</option>)}
            </select>
          </div>
        </div>
      )}

      {/* HİZMET VEREN — ADIM 3: GEREKLİ BELGELER */}
      {role === 'provider' && step === 3 && (
        <div className="lz-reg-fields">
          {PROVIDER_REQUIRED_DOCS.map((doc) => (
            <DocUploadRow key={doc.key} doc={doc} file={docs[doc.key]} onSelect={(f) => setDoc(doc.key, f)} />
          ))}
        </div>
      )}

      {/* HİZMET VEREN — ADIM 4: EK BİLGİLER */}
      {role === 'provider' && step === 4 && (
        <div className="lz-reg-fields">
          <div className="lz-reg-field-block">
            <span className="lz-reg-label">Açıklama <small>(Kendinizi tanıtın)</small></span>
            <textarea
              className="lz-reg-textarea"
              maxLength={300}
              rows={4}
              placeholder="Hizmetleriniz, deneyiminiz ve çalışma şekliniz hakkında kısa bilgi verin..."
              value={providerBio}
              onChange={(e) => setProviderBio(e.target.value)}
            />
            <span className="lz-reg-counter">{providerBio.length} / 300</span>
          </div>

          <div className="lz-reg-field-block">
            <span className="lz-reg-label">Ek Belgeler <small>(Opsiyonel)</small></span>
            <div className="lz-reg-extra-grid">
              {PROVIDER_EXTRA_DOCS.map((d) => {
                const Icon = d.icon;
                const f = docs[d.key];
                return (
                  <label key={d.key} className={`lz-reg-extra-tile ${f ? 'has-file' : ''}`}>
                    <span className="lz-reg-extra-ic">{f ? <Check size={18} /> : <Icon size={18} />}</span>
                    <strong>{d.label}</strong>
                    {d.sub && <small>{d.sub}</small>}
                    <input
                      type="file"
                      accept=".pdf,image/jpeg,image/png,image/webp"
                      style={{ display: 'none' }}
                      onChange={(e) => setDoc(d.key, e.target.files?.[0] || null)}
                    />
                  </label>
                );
              })}
            </div>
          </div>

          <label className="lz-reg-consent">
            <input type="checkbox" checked={termsOk} onChange={(e) => setTermsOk(e.target.checked)} />
            <span>KVKK Aydınlatma Metni ve Kullanıcı Sözleşmesi&apos;ni onaylıyorum.</span>
          </label>
        </div>
      )}

      {/* TASARIMCI — ADIM 2: UZMANLIK BİLGİLERİ */}
      {role === 'architect' && step === 2 && (
        <div className="lz-reg-fields">
          <div className="lz-reg-field-block">
            <span className="lz-reg-label">Unvan / Uzmanlık</span>
            <div className="lz-reg-pill-grid">
              {DESIGNER_TITLES.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`lz-reg-pill ${designerTitle === t ? 'on' : ''}`}
                  onClick={() => setDesignerTitle(t)}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="lz-reg-field-block">
            <span className="lz-reg-label">Eğitim Durumu</span>
            <select className="lz-auth-input lz-reg-select plain" value={education} onChange={(e) => setEducation(e.target.value)}>
              <option value="">Seçin</option>
              {EDUCATION_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
            </select>
          </div>

          <div className="lz-reg-field-block">
            <span className="lz-reg-label">Deneyim Süresi</span>
            <select className="lz-auth-input lz-reg-select plain" value={experience} onChange={(e) => setExperience(e.target.value)}>
              <option value="">Seçin</option>
              {EXPERIENCE_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
            </select>
          </div>

          <div className="lz-reg-field-block">
            <span className="lz-reg-label">Çalışma Alanları <small>(Birden fazla seçilebilir)</small></span>
            <div className="lz-reg-pill-grid">
              {DESIGNER_AREAS.map((area) => {
                const on = workAreas.includes(area);
                return (
                  <button
                    key={area}
                    type="button"
                    className={`lz-reg-pill ${on ? 'on' : ''}`}
                    onClick={() => toggleMulti(workAreas, setWorkAreas, area)}
                  >
                    {area}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TASARIMCI — ADIM 3: GEREKLİ BELGELER */}
      {role === 'architect' && step === 3 && (
        <div className="lz-reg-fields">
          {DESIGNER_REQUIRED_DOCS.map((doc) => (
            <DocUploadRow key={doc.key} doc={doc} file={docs[doc.key]} onSelect={(f) => setDoc(doc.key, f)} />
          ))}
        </div>
      )}

      {/* TASARIMCI — ADIM 4: PORTFOLYO BİLGİLERİ */}
      {role === 'architect' && step === 4 && (
        <div className="lz-reg-fields">
          <div className="lz-reg-field-block">
            <span className="lz-reg-label">Portfolyo</span>
            <label className="lz-reg-dropzone">
              <Upload size={22} />
              <strong>Proje Dosyaları / Görseller</strong>
              <small>(PDF, JPG, PNG — Maks. 50 MB)</small>
              <input
                type="file"
                multiple
                accept=".pdf,image/jpeg,image/png,image/webp"
                style={{ display: 'none' }}
                onChange={handlePortfolioAdd}
              />
            </label>

            {portfolioItems.length > 0 && (
              <div className="lz-reg-thumbs">
                {portfolioItems.map((it) => (
                  <div key={it.id} className="lz-reg-thumb">
                    {it.isImage && it.url ? (
                      <img src={it.url} alt={it.name} />
                    ) : (
                      <div className="lz-reg-thumb-file">
                        <ImageIcon size={18} />
                        <span>{it.name}</span>
                      </div>
                    )}
                    <button type="button" aria-label="Dosyayı kaldır" onClick={() => removePortfolioItem(it.id)}>
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lz-reg-field-block">
            <span className="lz-reg-label">Hakkımda</span>
            <textarea
              className="lz-reg-textarea"
              maxLength={300}
              rows={3}
              placeholder="Kendinizi ve tasarım anlayışınızı kısaca tanıtın..."
              value={designerBio}
              onChange={(e) => setDesignerBio(e.target.value)}
            />
            <span className="lz-reg-counter">{designerBio.length} / 300</span>
          </div>

          <label className="lz-reg-consent">
            <input type="checkbox" checked={termsOk} onChange={(e) => setTermsOk(e.target.checked)} />
            <span>KVKK Aydınlatma Metni ve Kullanıcı Sözleşmesi&apos;ni onaylıyorum.</span>
          </label>
        </div>
      )}

      <button type="submit" className="lz-auth-submit" disabled={busy}>
        {isFinalStep ? (
          <>
            <span>{busy ? 'Hesap oluşturuluyor…' : 'Hesabımı Oluştur'}</span>
            {!busy && <Check size={18} />}
          </>
        ) : (
          <>
            <span>Devam Et</span>
            <ArrowRight size={18} />
          </>
        )}
      </button>
    </form>
  );
}
