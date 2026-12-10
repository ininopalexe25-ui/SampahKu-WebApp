import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Snowfall from 'react-snowfall';
import {
  Eye, EyeOff, Mail, Lock, User, Phone, KeyRound, ShieldCheck, Truck, Wallet,
  Compass, Leaf, Sparkles, CheckCircle2, ArrowRight, Sun, Moon, Store, UserCheck, Snowflake,
} from 'lucide-react';

function BrandLogo({ size = 36 }) {
  return <img src="/logo.svg" alt="Logo SampahKu" width={size} height={size} className="brand-logo" />;
}

const formTransition = {
  initial: { opacity: 0, y: 14, filter: 'blur(4px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  exit: { opacity: 0, y: -12, filter: 'blur(4px)' },
  transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] },
};

const panelSpring = { type: 'spring', stiffness: 135, damping: 24, mass: 0.9 };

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

  const isRegister = authMode === 'register';

  return (
    <div className="auth-stage">
      {/* Efek atmosfer Winter lembut di latar luar halaman Auth */}
      {!reducedMotion && (
        <div className="auth-snow-outer" aria-hidden="true">
          <Snowfall
            snowflakeCount={34}
            color={theme === 'dark' ? 'rgba(239, 226, 188, 0.34)' : 'rgba(201, 169, 97, 0.32)'}
            radius={[0.8, 2.2]}
            speed={[0.3, 0.95]}
            wind={[-0.25, 0.45]}
            style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
          />
        </div>
      )}

      {/* Tombol ganti tema terang / gelap di sudut kanan atas */}
      <motion.button
        type="button"
        className="auth-theme-btn"
        onClick={toggleTheme}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.94 }}
        aria-label={theme === 'dark' ? 'Ubah ke tema terang' : 'Ubah ke tema gelap'}
        title={theme === 'dark' ? 'Tema Terang' : 'Tema Gelap'}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={theme}
            initial={{ rotate: -60, opacity: 0, scale: 0.7 }}
            animate={{ rotate: 0, opacity: 1, scale: 1 }}
            exit={{ rotate: 60, opacity: 0, scale: 0.7 }}
            transition={{ duration: 0.22 }}
            style={{ display: 'flex', alignItems: 'center', gap: 6 }}
          >
            {theme === 'dark' ? <><Sun size={16} /> Terang</> : <><Moon size={16} /> Gelap</>}
          </motion.span>
        </AnimatePresence>
      </motion.button>

      <div className={`auth-shell ${isRegister ? 'mode-register' : 'mode-login'}`} role="group" aria-label="Autentikasi akun SampahKu">
        {/* ===== PANEL SHOWCASE EMERALD + WINTER SNOWFALL (meluncur halus kiri ↔ kanan) ===== */}
        <motion.aside
          layout
          transition={panelSpring}
          className="auth-showcase"
          style={{ order: isRegister ? 2 : 1 }}
        >
          <div className="auth-showcase-aurora" aria-hidden="true" />
          {!reducedMotion && (
            <div className="auth-snow-inner" aria-hidden="true">
              <Snowfall
                snowflakeCount={56}
                color="rgba(247, 236, 203, 0.58)"
                radius={[0.9, 2.8]}
                speed={[0.45, 1.35]}
                wind={[-0.3, 0.55]}
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
              />
            </div>
          )}

          <div className="auth-showcase-top">
            <div className="auth-showcase-logo">
              <BrandLogo size={38} />
              <span>Sampah<b>Ku</b></span>
            </div>
            <span className="auth-winter-pill"><Snowflake size={12} /> Eco Marketplace</span>
          </div>

          <AnimatePresence mode="wait">
            {isRegister ? (
              <motion.div key="sc-reg" className="auth-showcase-body" {...formTransition}>
                <h2 className="auth-hero-title">Mulai Ubah Sampah<br />Jadi <em>Saldo Nyata.</em></h2>
                <p className="auth-hero-desc">Daftar gratis dalam hitungan detik — bandingkan harga depo, jadwalkan jemput gratis, dan pantau penimbangan digital.</p>

                <div className="auth-float-stack">
                  <div className="auth-glass-card float-a">
                    <div className="agc-head"><Sparkles size={15} /> Alur Setoran 3 Langkah</div>
                    <div className="agc-steps">
                      <span><b>1</b> Pilah &amp; pilih depo terdekat</span>
                      <span><b>2</b> Dijemput &amp; ditimbang digital</span>
                      <span><b>3</b> Cair instan ke SampahPay Rp0</span>
                    </div>
                  </div>
                  <div className="auth-glass-card compact float-b">
                    <span className="agc-icon"><Leaf size={18} /></span>
                    <div>
                      <b>Kontribusi SDG 11 &amp; 12</b>
                      <span>Rata-rata hemat 18 kg CO₂e tiap bulan per rumah</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div key="sc-log" className="auth-showcase-body" {...formTransition}>
                <h2 className="auth-hero-title">Selamat Datang<br /><em>Kembali!</em></h2>
                <p className="auth-hero-desc">Lanjutkan setoran rongsokan terjadwal, pantau rute terpendek Dijkstra, dan kelola saldo SampahPay-mu.</p>

                <div className="auth-float-stack">
                  <div className="auth-glass-card float-a">
                    <div className="agc-row">
                      <span className="agc-head"><Wallet size={15} /> SampahPay</span>
                      <span className="agc-live"><i className="live-dot" /> Aktif</span>
                    </div>
                    <div className="agc-balance">Rp75.000</div>
                    <div className="agc-sub">Terakhir masuk <b>+Rp21.250</b> · Bebas biaya admin</div>
                  </div>
                  <div className="auth-glass-card compact float-b">
                    <span className="agc-icon"><Compass size={18} /></span>
                    <div>
                      <b>Depo Terdekat · 2.3 km</b>
                      <span>Rute otomatis tercepat dihitung via Graph Dijkstra</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="auth-showcase-foot">
            <span><ShieldCheck size={14} /> Timbangan Digital</span>
            <span><Truck size={14} /> Jemput Gratis</span>
            <span><Leaf size={14} /> SDG 11 &amp; 12</span>
          </div>
        </motion.aside>

        {/* ===== PANEL FORM (meluncur halus mengisi sisi berlawanan tanpa ruang kosong berlebih) ===== */}
        <motion.section
          layout
          transition={panelSpring}
          className="auth-form-pane"
          style={{ order: isRegister ? 1 : 2 }}
        >
          <div className="auth-form-inner">
            <div className="auth-mobile-brand">
              <BrandLogo size={34} />
              <span>Sampah<b>Ku</b></span>
            </div>

            {/* Sliding segmented switcher Masuk | Daftar */}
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
                <motion.div key="form-forgot" {...formTransition}>
                  <h1 className="auth-form-title">Lupa Kata Sandi</h1>
                  <p className="auth-form-sub">{forgotStep === 1 ? 'Masukkan email akunmu — kami buatkan kode reset 6 digit.' : 'Masukkan kode reset 6 digit beserta sandi barumu.'}</p>
                  {resetInfo && <div className="okmsg"><CheckCircle2 size={16} />{resetInfo}</div>}
                  <form className="auth-form" onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      if (forgotStep === 1) await onForgot();
                      else await onReset();
                    } catch (ex) { setErr(ex.message); }
                  }}>
                    <label className="auth-field">
                      <span>Email Akun</span>
                      <div className="auth-input-wrap">
                        <Mail size={16} className="af-ic" />
                        <input type="text" autoComplete="email" required disabled={forgotStep === 2} placeholder="warga@demo.id" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} />
                      </div>
                    </label>
                    {forgotStep === 2 && <>
                      <label className="auth-field">
                        <span>Kode Reset 6 Digit</span>
                        <div className="auth-input-wrap">
                          <KeyRound size={16} className="af-ic" />
                          <input type="text" required inputMode="numeric" maxLength={6} placeholder="123456" value={resetCode} onChange={(e) => setResetCode(e.target.value)} />
                        </div>
                      </label>
                      <label className="auth-field">
                        <span>Sandi Baru (min. 6 karakter)</span>
                        <div className="auth-input-wrap">
                          <Lock size={16} className="af-ic" />
                          <input type={showPw ? 'text' : 'password'} autoComplete="new-password" required placeholder="••••••••" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                          <button className="af-eye" type="button" aria-label={showPw ? 'Sembunyikan' : 'Tampilkan'} onClick={() => setShowPw(!showPw)}>{showPw ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                        </div>
                      </label>
                    </>}
                    <motion.button whileHover={{ y: -1 }} whileTap={{ scale: 0.985 }} type="submit" className="btn-submit">
                      {forgotStep === 1 ? 'Kirim Kode Reset' : 'Simpan Sandi Baru'} <ArrowRight size={16} />
                    </motion.button>
                    <p className="switch-row"><button type="button" className="switch-btn" onClick={() => { setAuthMode('login'); setForgotStep(1); setResetInfo(''); setErr(''); }}>← Kembali ke Masuk</button></p>
                  </form>
                </motion.div>
              )}

              {authMode === 'login' && (
                <motion.div key="form-login" {...formTransition}>
                  <h1 className="auth-form-title">Masuk ke Akun</h1>
                  <p className="auth-form-sub">Akses harga depo terbaru, jadwal penjemputan, dan dompet SampahPay.</p>
                  {resetInfo && <div className="okmsg"><CheckCircle2 size={16} />{resetInfo}</div>}
                  <form className="auth-form" onSubmit={async (e) => { e.preventDefault(); try { await doLogin(authForm.email, authForm.password); } catch (ex) { setErr(ex.message); } }}>
                    <label className="auth-field">
                      <span>Email / Nomor Ponsel</span>
                      <div className="auth-input-wrap">
                        <Mail size={16} className="af-ic" />
                        <input type="text" autoComplete="username" required placeholder="warga@demo.id" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} />
                      </div>
                    </label>
                    <label className="auth-field">
                      <span>Kata Sandi</span>
                      <div className="auth-input-wrap">
                        <Lock size={16} className="af-ic" />
                        <input type={showPw ? 'text' : 'password'} autoComplete="current-password" required placeholder="••••••••" value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} />
                        <button className="af-eye" type="button" aria-label={showPw ? 'Sembunyikan sandi' : 'Tampilkan sandi'} onClick={() => setShowPw(!showPw)}>{showPw ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                      </div>
                    </label>
                    <div className="form-options">
                      <label className="remember"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> <span>Ingat saya</span></label>
                      <button type="button" className="text-link" onClick={() => { setAuthMode('forgot'); setForgotStep(1); setForgotEmail(authForm.email || ''); setResetInfo(''); setErr(''); }}>Lupa sandi?</button>
                    </div>
                    <motion.button whileHover={{ y: -1 }} whileTap={{ scale: 0.985 }} type="submit" className="btn-submit">
                      Masuk Sekarang <ArrowRight size={16} />
                    </motion.button>
                  </form>

                  <div className="auth-divider"><span>atau masuk cepat akun demo</span></div>
                  <div className="demo-cards">
                    <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} type="button" className="demo-card" onClick={async () => { try { await doLogin('warga@demo.id', 'demo1234'); } catch (ex) { setErr(ex.message); } }}>
                      <UserCheck size={17} />
                      <b>Warga</b>
                      <span>Jual &amp; Dompet</span>
                    </motion.button>
                    <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} type="button" className="demo-card" onClick={async () => { try { await doLogin('collector1@demo.id', 'demo1234'); } catch (ex) { setErr(ex.message); } }}>
                      <Store size={17} />
                      <b>Pengepul</b>
                      <span>Antrean FIFO</span>
                    </motion.button>
                    <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} type="button" className="demo-card" onClick={async () => { try { await doLogin('admin@demo.id', 'demo1234'); } catch (ex) { setErr(ex.message); } }}>
                      <ShieldCheck size={17} />
                      <b>Admin</b>
                      <span>Kliring &amp; Lab</span>
                    </motion.button>
                  </div>
                </motion.div>
              )}

              {authMode === 'register' && (
                <motion.div key="form-register" {...formTransition}>
                  <h1 className="auth-form-title">Buat Akun Warga</h1>
                  <p className="auth-form-sub">Gratis tanpa biaya pendaftaran — langsung aktif dengan dompet SampahPay.</p>
                  <form className="auth-form" onSubmit={async (e) => { e.preventDefault(); try { await onRegister(); } catch (ex) { setErr(ex.message); } }}>
                    <div className="auth-grid-2">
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
                    </div>
                    <label className="auth-field">
                      <span>Alamat Email</span>
                      <div className="auth-input-wrap">
                        <Mail size={16} className="af-ic" />
                        <input type="email" autoComplete="email" required placeholder="nama@email.com" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} />
                      </div>
                    </label>
                    <div className="auth-grid-2">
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
                    </div>
                    <motion.button whileHover={{ y: -1 }} whileTap={{ scale: 0.985 }} type="submit" className="btn-submit">
                      Daftar &amp; Mulai Setor <ArrowRight size={16} />
                    </motion.button>
                  </form>

                  <div className="auth-perks">
                    <span><CheckCircle2 size={14} /> Bebas biaya jemput &amp; admin</span>
                    <span><CheckCircle2 size={14} /> Harga transparan antar depo</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.section>
      </div>

      <p className="auth-footer-note">SampahKu — Marketplace Daur Ulang Transparan · Proyek Akhir Struktur Data</p>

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
