import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from 'framer-motion';
import Snowfall from 'react-snowfall';
import {
  Eye, EyeOff, Mail, Lock, User, Phone, KeyRound, ShieldCheck, Truck, Wallet,
  Compass, Leaf, CheckCircle2, ArrowRight, Sun, Moon, Store, UserCheck, Snowflake, Scale,
} from 'lucide-react';

function BrandLogo({ size = 38 }) {
  return <img src="/logo.svg" alt="Logo SampahKu" width={size} height={size} className="brand-logo" />;
}

// Koreografi animasi bertingkat untuk form (staggered spring cascade)
const formWrapVariants = {
  hidden: { opacity: 0, x: 18 },
  show: {
    opacity: 1, x: 0,
    transition: { duration: 0.36, ease: [0.22, 1, 0.36, 1], staggerChildren: 0.055, delayChildren: 0.04 },
  },
  exit: { opacity: 0, x: -16, transition: { duration: 0.22, ease: [0.4, 0, 1, 1] } },
};

const fieldItem = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 260, damping: 24 } },
};

// Masked editorial headline reveal
const headlineReveal = {
  hidden: { opacity: 0, y: 28 },
  show: (i = 0) => ({
    opacity: 1, y: 0,
    transition: { duration: 0.48, delay: 0.06 + i * 0.08, ease: [0.22, 1, 0.36, 1] },
  }),
  exit: { opacity: 0, y: -14, transition: { duration: 0.2 } },
};

const cardTrail = {
  hidden: { opacity: 0, y: 22, scale: 0.96 },
  show: (i = 0) => ({
    opacity: 1, y: 0, scale: 1,
    transition: { type: 'spring', stiffness: 180, damping: 22, delay: 0.14 + i * 0.09 },
  }),
  exit: { opacity: 0, y: -14, scale: 0.97, transition: { duration: 0.2 } },
};

const panelGlide = { type: 'spring', stiffness: 125, damping: 24, mass: 0.92 };

export default function AuthScreen({
  authMode, setAuthMode, authForm, setAuthForm,
  showPw, setShowPw, remember, setRemember,
  forgotStep, setForgotStep, forgotEmail, setForgotEmail,
  resetCode, setResetCode, newPassword, setNewPassword,
  resetInfo, setResetInfo, err, setErr,
  doLogin, onRegister, onForgot, onReset,
  theme, toggleTheme,
}) {
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // Mouse-tracking parallax halus pada panel Showcase Emerald (tanpa distorsi kaku)
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const smoothX = useSpring(rawX, { stiffness: 90, damping: 20 });
  const smoothY = useSpring(rawY, { stiffness: 90, damping: 20 });
  const cardMoveX = useTransform(smoothX, [-0.5, 0.5], [-10, 10]);
  const cardMoveY = useTransform(smoothY, [-0.5, 0.5], [-8, 8]);
  const orbMoveX = useTransform(smoothX, [-0.5, 0.5], [-26, 26]);
  const orbMoveY = useTransform(smoothY, [-0.5, 0.5], [-22, 22]);

  const onShowcaseMove = (e) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    rawX.set((e.clientX - rect.left) / rect.width - 0.5);
    rawY.set((e.clientY - rect.top) / rect.height - 0.5);
  };
  const onShowcaseLeave = () => { rawX.set(0); rawY.set(0); };

  const isRegister = authMode === 'register';

  return (
    <div className={`auth-full ${isRegister ? 'mode-register' : 'mode-login'}`} role="group" aria-label="Autentikasi akun SampahKu">
      {/* Tombol ganti tema melayang rapi di sudut kanan atas */}
      <motion.button
        type="button"
        className="auth-theme-btn"
        onClick={toggleTheme}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.94 }}
        aria-label={theme === 'dark' ? 'Ubah ke tema terang' : 'Ubah ke tema gelap'}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={theme}
            initial={{ rotate: -65, opacity: 0, scale: 0.7 }}
            animate={{ rotate: 0, opacity: 1, scale: 1 }}
            exit={{ rotate: 65, opacity: 0, scale: 0.7 }}
            transition={{ duration: 0.22 }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            {theme === 'dark' ? <><Sun size={15} /> Terang</> : <><Moon size={15} /> Gelap</>}
          </motion.span>
        </AnimatePresence>
      </motion.button>

      {/* ===== PANEL 1: FULL-HEIGHT EMERALD WINTER SHOWCASE (50vw × 100vh, meluncur mulus kiri ↔ kanan) ===== */}
      <motion.aside
        layout
        transition={panelGlide}
        className="auth-full-showcase"
        style={{ order: isRegister ? 2 : 1 }}
        onMouseMove={onShowcaseMove}
        onMouseLeave={onShowcaseLeave}
      >
        <motion.div className="auth-showcase-aurora" style={{ x: orbMoveX, y: orbMoveY }} aria-hidden="true" />
        <div className="auth-showcase-rings" aria-hidden="true" />

        {/* Dual-depth Winter Snowfall (lapisan dekat tajam + lapisan jauh lembut) */}
        {!reducedMotion && (
          <div className="auth-snow-inner" aria-hidden="true">
            <Snowfall
              snowflakeCount={44}
              color="rgba(255, 255, 255, 0.52)"
              radius={[0.7, 2.2]}
              speed={[0.35, 1.1]}
              wind={[-0.25, 0.45]}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
            />
            <Snowfall
              snowflakeCount={24}
              color="rgba(245, 232, 195, 0.46)"
              radius={[1.8, 3.6]}
              speed={[0.6, 1.55]}
              wind={[-0.4, 0.7]}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
            />
          </div>
        )}

        <div className="auth-full-showcase-wrap">
          <div className="auth-showcase-top">
            <div className="auth-showcase-logo">
              <BrandLogo size={42} />
              <span>Sampah<b>Ku</b></span>
            </div>
            <span className="auth-winter-pill"><Snowflake size={12} /> Surabaya · 4 Depo Aktif</span>
          </div>

          <AnimatePresence mode="wait">
            {isRegister ? (
              <motion.div key="sc-reg" className="auth-showcase-body" initial="hidden" animate="show" exit="exit">
                <div className="mask-line">
                  <motion.h2 className="auth-hero-title" variants={headlineReveal} custom={0}>
                    Mulai Ubah Sampah
                  </motion.h2>
                </div>
                <div className="mask-line">
                  <motion.h2 className="auth-hero-title" variants={headlineReveal} custom={1} style={{ marginTop: -6 }}>
                    Jadi <em>Saldo Nyata.</em>
                  </motion.h2>
                </div>
                <motion.p className="auth-hero-desc" variants={headlineReveal} custom={2}>
                  Daftar gratis — cek harga kiloan terbuka antar depo, jadwalkan jemput ke rumah, dan terima pencairan ke SampahPay tanpa potongan.
                </motion.p>

                <motion.div className="auth-float-stack" style={{ x: cardMoveX, y: cardMoveY }}>
                  <motion.div className="auth-glass-card float-a" variants={cardTrail} custom={0}>
                    <div className="agc-head"><Scale size={14} /> ALUR SETORAN TRANSPARAN</div>
                    <div className="agc-steps">
                      <span><b>1</b> Pilah di rumah &amp; bandingkan harga per depo</span>
                      <span><b>2</b> Jemput gratis atau antar sendiri ke depo</span>
                      <span><b>3</b> Timbang digital bersama, saldo cair Rp0 admin</span>
                    </div>
                  </motion.div>
                  <motion.div className="auth-glass-card compact float-b" variants={cardTrail} custom={1}>
                    <span className="agc-icon"><Leaf size={18} /></span>
                    <div>
                      <b>Kontribusi Nyata SDG 11 &amp; 12</b>
                      <span>Plastik, logam, kertas, elektronik &amp; jelantah kembali terdaur ulang</span>
                    </div>
                  </motion.div>
                </motion.div>
              </motion.div>
            ) : (
              <motion.div key="sc-log" className="auth-showcase-body" initial="hidden" animate="show" exit="exit">
                <div className="mask-line">
                  <motion.h2 className="auth-hero-title" variants={headlineReveal} custom={0}>
                    Selamat Datang
                  </motion.h2>
                </div>
                <div className="mask-line">
                  <motion.h2 className="auth-hero-title" variants={headlineReveal} custom={1} style={{ marginTop: -6 }}>
                    <em>Kembali!</em>
                  </motion.h2>
                </div>
                <motion.p className="auth-hero-desc" variants={headlineReveal} custom={2}>
                  Lanjutkan setoran rongsokan, pantau rute terpendek menuju depo terdekat, dan kelola mutasi saldo SampahPay-mu.
                </motion.p>

                <motion.div className="auth-float-stack" style={{ x: cardMoveX, y: cardMoveY }}>
                  <motion.div className="auth-glass-card float-a" variants={cardTrail} custom={0}>
                    <div className="agc-row">
                      <span className="agc-head"><Wallet size={14} /> SAMPAHPAY DEMO</span>
                      <span className="agc-live"><i className="live-dot" /> Aktif</span>
                    </div>
                    <div className="agc-balance">Rp75.000</div>
                    <div className="agc-sub">Setoran terakhir <b>+Rp21.250</b> · Bebas biaya admin</div>
                  </motion.div>
                  <motion.div className="auth-glass-card compact float-b" variants={cardTrail} custom={1}>
                    <span className="agc-icon"><Compass size={18} /></span>
                    <div>
                      <b>Depo Terdekat · 2.3 km</b>
                      <span>Depo Jelantah Bu Rina · rute terpendek via Dijkstra</span>
                    </div>
                  </motion.div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="auth-showcase-foot">
            <span><ShieldCheck size={14} /> Timbangan Digital</span>
            <span><Truck size={14} /> Jemput Gratis</span>
            <span><Leaf size={14} /> SDG 11 &amp; 12</span>
          </div>
        </div>
      </motion.aside>

      {/* ===== PANEL 2: FULL-HEIGHT FORM CANVAS (50vw × 100vh, meluncur berlawanan tanpa ruang kopong) ===== */}
      <motion.section
        layout
        transition={panelGlide}
        className="auth-full-form"
        style={{ order: isRegister ? 1 : 2 }}
      >
        {/* Lapisan salju tipis sangat halus di atas sisi form juga agar menyatu */}
        {!reducedMotion && (
          <div className="auth-snow-subtle" aria-hidden="true">
            <Snowfall
              snowflakeCount={20}
              color={theme === 'dark' ? 'rgba(230, 201, 122, 0.26)' : 'rgba(184, 142, 56, 0.24)'}
              radius={[0.7, 2.0]}
              speed={[0.28, 0.85]}
              wind={[-0.2, 0.4]}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
            />
          </div>
        )}

        <div className="auth-form-card">
          <div className="auth-mobile-brand">
            <BrandLogo size={34} />
            <span>Sampah<b>Ku</b></span>
          </div>

          {authMode !== 'forgot' && (
            <div className="auth-tabs" role="tablist" aria-label="Pilih mode autentikasi">
              {[['login', 'Masuk'], ['register', 'Daftar']].map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={authMode === m}
                  className={`auth-tab ${authMode === m ? 'active' : ''}`}
                  onClick={() => { setAuthMode(m); setErr(''); }}
                >
                  {authMode === m && (
                    <motion.span
                      layoutId="authTabIndicator"
                      className="auth-tab-pill"
                      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                    />
                  )}
                  <span style={{ position: 'relative', zIndex: 1 }}>{label}</span>
                </button>
              ))}
            </div>
          )}

          <AnimatePresence mode="wait">
            {authMode === 'forgot' && (
              <motion.div key="form-forgot" variants={formWrapVariants} initial="hidden" animate="show" exit="exit">
                <motion.h1 variants={fieldItem} className="auth-form-title">Lupa Kata Sandi</motion.h1>
                <motion.p variants={fieldItem} className="auth-form-sub">
                  {forgotStep === 1 ? 'Masukkan email akunmu — kami buatkan kode reset 6 digit.' : 'Masukkan kode reset 6 digit beserta sandi barumu.'}
                </motion.p>
                {resetInfo && <div className="okmsg"><CheckCircle2 size={16} />{resetInfo}</div>}
                <form className="auth-form" onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    if (forgotStep === 1) await onForgot();
                    else await onReset();
                  } catch (ex) { setErr(ex.message); }
                }}>
                  <motion.label variants={fieldItem} className="auth-field">
                    <span>Email Akun</span>
                    <div className="auth-input-wrap">
                      <Mail size={16} className="af-ic" />
                      <input type="text" autoComplete="email" required disabled={forgotStep === 2} placeholder="warga@demo.id" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} />
                    </div>
                  </motion.label>
                  {forgotStep === 2 && <>
                    <motion.label variants={fieldItem} className="auth-field">
                      <span>Kode Reset 6 Digit</span>
                      <div className="auth-input-wrap">
                        <KeyRound size={16} className="af-ic" />
                        <input type="text" required inputMode="numeric" maxLength={6} placeholder="123456" value={resetCode} onChange={(e) => setResetCode(e.target.value)} />
                      </div>
                    </motion.label>
                    <motion.label variants={fieldItem} className="auth-field">
                      <span>Sandi Baru (min. 6 karakter)</span>
                      <div className="auth-input-wrap">
                        <Lock size={16} className="af-ic" />
                        <input type={showPw ? 'text' : 'password'} autoComplete="new-password" required placeholder="••••••••" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                        <button className="af-eye" type="button" aria-label={showPw ? 'Sembunyikan' : 'Tampilkan'} onClick={() => setShowPw(!showPw)}>{showPw ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                      </div>
                    </motion.label>
                  </>}
                  <motion.button variants={fieldItem} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} type="submit" className="btn-submit">
                    {forgotStep === 1 ? 'Kirim Kode Reset' : 'Simpan Sandi Baru'} <ArrowRight size={16} />
                  </motion.button>
                  <motion.p variants={fieldItem} className="switch-row">
                    <button type="button" className="switch-btn" onClick={() => { setAuthMode('login'); setForgotStep(1); setResetInfo(''); setErr(''); }}>← Kembali ke Masuk</button>
                  </motion.p>
                </form>
              </motion.div>
            )}

            {authMode === 'login' && (
              <motion.div key="form-login" variants={formWrapVariants} initial="hidden" animate="show" exit="exit">
                <motion.h1 variants={fieldItem} className="auth-form-title">Masuk ke Akun</motion.h1>
                <motion.p variants={fieldItem} className="auth-form-sub">Akses daftar harga depo hari ini, jadwal jemput, dan saldo SampahPay.</motion.p>
                {resetInfo && <div className="okmsg"><CheckCircle2 size={16} />{resetInfo}</div>}
                <form className="auth-form" onSubmit={async (e) => { e.preventDefault(); try { await doLogin(authForm.email, authForm.password); } catch (ex) { setErr(ex.message); } }}>
                  <motion.label variants={fieldItem} className="auth-field">
                    <span>Email / Nomor Ponsel</span>
                    <div className="auth-input-wrap">
                      <Mail size={16} className="af-ic" />
                      <input type="text" autoComplete="username" required placeholder="warga@demo.id" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} />
                    </div>
                  </motion.label>
                  <motion.label variants={fieldItem} className="auth-field">
                    <span>Kata Sandi</span>
                    <div className="auth-input-wrap">
                      <Lock size={16} className="af-ic" />
                      <input type={showPw ? 'text' : 'password'} autoComplete="current-password" required placeholder="••••••••" value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} />
                      <button className="af-eye" type="button" aria-label={showPw ? 'Sembunyikan sandi' : 'Tampilkan sandi'} onClick={() => setShowPw(!showPw)}>{showPw ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                    </div>
                  </motion.label>
                  <motion.div variants={fieldItem} className="form-options">
                    <label className="remember"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> <span>Ingat saya</span></label>
                    <button type="button" className="text-link" onClick={() => { setAuthMode('forgot'); setForgotStep(1); setForgotEmail(authForm.email || ''); setResetInfo(''); setErr(''); }}>Lupa sandi?</button>
                  </motion.div>
                  <motion.button variants={fieldItem} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} type="submit" className="btn-submit">
                    Masuk Sekarang <ArrowRight size={16} />
                  </motion.button>
                </form>

                <motion.div variants={fieldItem} className="auth-divider"><span>atau masuk cepat akun demo</span></motion.div>
                <motion.div variants={fieldItem} className="demo-cards">
                  <motion.button whileHover={{ y: -3, scale: 1.02 }} whileTap={{ scale: 0.96 }} type="button" className="demo-card" onClick={async () => { try { await doLogin('warga@demo.id', 'demo1234'); } catch (ex) { setErr(ex.message); } }}>
                    <UserCheck size={18} />
                    <b>Warga</b>
                    <span>Jual &amp; Dompet</span>
                  </motion.button>
                  <motion.button whileHover={{ y: -3, scale: 1.02 }} whileTap={{ scale: 0.96 }} type="button" className="demo-card" onClick={async () => { try { await doLogin('collector1@demo.id', 'demo1234'); } catch (ex) { setErr(ex.message); } }}>
                    <Store size={18} />
                    <b>Pengepul</b>
                    <span>Antrean FIFO</span>
                  </motion.button>
                  <motion.button whileHover={{ y: -3, scale: 1.02 }} whileTap={{ scale: 0.96 }} type="button" className="demo-card" onClick={async () => { try { await doLogin('admin@demo.id', 'demo1234'); } catch (ex) { setErr(ex.message); } }}>
                    <ShieldCheck size={18} />
                    <b>Admin</b>
                    <span>Kliring &amp; Lab</span>
                  </motion.button>
                </motion.div>
              </motion.div>
            )}

            {authMode === 'register' && (
              <motion.div key="form-register" variants={formWrapVariants} initial="hidden" animate="show" exit="exit">
                <motion.h1 variants={fieldItem} className="auth-form-title">Buat Akun Warga</motion.h1>
                <motion.p variants={fieldItem} className="auth-form-sub">Gratis tanpa biaya pendaftaran — langsung aktif dengan dompet SampahPay.</motion.p>
                <form className="auth-form" onSubmit={async (e) => { e.preventDefault(); try { await onRegister(); } catch (ex) { setErr(ex.message); } }}>
                  <motion.div variants={fieldItem} className="auth-grid-2">
                    <label className="auth-field">
                      <span>Nama Lengkap</span>
                      <div className="auth-input-wrap">
                        <User size={16} className="af-ic" />
                        <input type="text" autoComplete="name" required placeholder="Budi Santoso" value={authForm.name} onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })} />
                      </div>
                    </label>
                    <label className="auth-field">
                      <span>No. WhatsApp</span>
                      <div className="auth-input-wrap">
                        <Phone size={16} className="af-ic" />
                        <input type="text" autoComplete="tel" placeholder="0812-xxxx-xxxx" value={authForm.phone} onChange={(e) => setAuthForm({ ...authForm, phone: e.target.value })} />
                      </div>
                    </label>
                  </motion.div>
                  <motion.label variants={fieldItem} className="auth-field">
                    <span>Alamat Email</span>
                    <div className="auth-input-wrap">
                      <Mail size={16} className="af-ic" />
                      <input type="email" autoComplete="email" required placeholder="nama@email.com" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} />
                    </div>
                  </motion.label>
                  <motion.div variants={fieldItem} className="auth-grid-2">
                    <label className="auth-field">
                      <span>Kata Sandi</span>
                      <div className="auth-input-wrap">
                        <Lock size={16} className="af-ic" />
                        <input type={showPw ? 'text' : 'password'} autoComplete="new-password" required placeholder="Min. 6 karakter" value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} />
                        <button className="af-eye" type="button" aria-label={showPw ? 'Sembunyikan' : 'Tampilkan'} onClick={() => setShowPw(!showPw)}>{showPw ? <EyeOff size={15} /> : <Eye size={15} />}</button>
                      </div>
                    </label>
                    <label className="auth-field">
                      <span>PIN SampahPay</span>
                      <div className="auth-input-wrap">
                        <KeyRound size={16} className="af-ic" />
                        <input type="text" inputMode="numeric" maxLength={6} placeholder="6 digit" value={authForm.pin} onChange={(e) => setAuthForm({ ...authForm, pin: e.target.value })} />
                      </div>
                    </label>
                  </motion.div>
                  <motion.button variants={fieldItem} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} type="submit" className="btn-submit">
                    Daftar &amp; Mulai Setor <ArrowRight size={16} />
                  </motion.button>
                </form>

                <motion.div variants={fieldItem} className="auth-perks">
                  <span><CheckCircle2 size={14} /> Bebas biaya jemput &amp; admin</span>
                  <span><CheckCircle2 size={14} /> Harga terbuka antar depo</span>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          <p className="auth-inline-foot">SampahKu · Marketplace Rongsokan Transparan</p>
        </div>
      </motion.section>

      <AnimatePresence>
        {err && (
          <motion.div className="auth-toast" role="alert" onClick={() => setErr('')}
            initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }}>
            {err}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
