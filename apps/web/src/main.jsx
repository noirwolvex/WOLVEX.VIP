import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { supabase } from './lib/supabase';
import ProfileOnboarding from './ProfileOnboarding';
import Dashboard from './Dashboard';
import './styles.css';
import './auth-overrides.css';
import './dashboard.css';

function WMark() { return <div className="wmark" aria-hidden="true"><span>W</span></div>; }
function GoogleIcon() { return <svg className="google-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M21.35 12.23c0-.72-.06-1.42-.18-2.09H12v3.96h5.24a4.48 4.48 0 0 1-1.94 2.94v2.45h3.14c1.84-1.69 2.91-4.18 2.91-7.26Z"/><path fill="#34A853" d="M12 21.6c2.63 0 4.84-.87 6.45-2.36l-3.14-2.45c-.87.58-1.98.92-3.31.92-2.54 0-4.7-1.72-5.47-4.03H3.28v2.53A9.73 9.73 0 0 0 12 21.6Z"/><path fill="#FBBC05" d="M6.53 13.68a5.84 5.84 0 0 1 0-3.36V7.79H3.28a9.76 9.76 0 0 0 0 8.42l3.25-2.53Z"/><path fill="#EA4335" d="M12 6.29c1.43 0 2.71.49 3.72 1.45l2.79-2.79C16.83 3.4 14.63 2.4 12 2.4a9.73 9.73 0 0 0-8.72 5.39l3.25 2.53C7.3 8.01 9.46 6.29 12 6.29Z"/></svg>; }
function completeProfile(p) { return !!(p?.username?.trim() && p?.display_name?.trim()); }

function App() {
  const [session,setSession]=useState(null); const [profile,setProfile]=useState(undefined);
  const [mode,setMode]=useState('create'); const [email,setEmail]=useState(''); const [password,setPassword]=useState('');
  const [loading,setLoading]=useState(false); const [message,setMessage]=useState(''); const [error,setError]=useState('');
  const clearFeedback=()=>{setError('');setMessage('');};
  const getProfile=async(id)=>{ const {data,error:e}=await supabase.from('profiles').select('id,username,display_name,avatar_url,bio').eq('id',id).maybeSingle(); if(e) throw e; return data; };

  useEffect(()=>{
    let mounted=true;
    const hydrate=async()=>{ try{ const {data,error:e}=await supabase.auth.getSession(); if(!mounted) return; if(e) throw e; const s=data.session; setSession(s); if(!s){setProfile(null);return;} setProfile(await getProfile(s.user.id)); }catch(e){ if(mounted){setError(e instanceof Error?e.message:'Unable to load your profile.');setProfile(null);} } };
    hydrate();
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,s)=>{ setSession(s); if(!s){setProfile(null);return;} setProfile(undefined); setTimeout(async()=>{try{const p=await getProfile(s.user.id);if(mounted)setProfile(p);}catch(e){if(mounted){setError(e instanceof Error?e.message:'Unable to load your profile.');setProfile(null);}}},0); });
    return()=>{mounted=false;subscription.unsubscribe();};
  },[]);

  const submitAuth=async(e)=>{e.preventDefault();clearFeedback();if(!email.trim()||!password){setError('Enter your email and password to continue.');return;}if(password.length<8){setError('Your password must contain at least 8 characters.');return;}try{setLoading(true);if(mode==='create'){const {data,error:e}=await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:window.location.origin}});if(e)throw e;if(data.session)await supabase.auth.signOut();setMode('login');setMessage('Account created. Check your email to verify your account, then sign in below.');}else{const {data,error:e}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(e)throw e;setSession(data.session);setProfile(undefined);}}catch(e){setError(e instanceof Error?e.message:'Authentication failed.');}finally{setLoading(false);}};
  const google=async()=>{clearFeedback();setLoading(true);try{const {error:e}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin}});if(e)throw e;}catch(e){setError(e instanceof Error?e.message:'Unable to continue with Google.');setLoading(false);}};
  const logout=async()=>{clearFeedback();setLoading(true);try{const {error:e}=await supabase.auth.signOut();if(e)throw e;setSession(null);setProfile(null);}catch(e){setError(e instanceof Error?e.message:'Unable to log out.');}finally{setLoading(false);}};

  if(session&&profile===undefined) return <main className="site-shell signed-in-shell"><section className="loading-screen"><div className="wmark"><span>W</span></div><p>Preparing your WOLVEX identity…</p></section></main>;
  if(session&&!completeProfile(profile)) return <ProfileOnboarding user={session.user} profile={profile} onComplete={setProfile}/>;
  if(session) return <Dashboard user={session.user} profile={profile} onLogout={logout} loading={loading}/>;

  const create=mode==='create';
  return <main className="site-shell" id="top"><header className="topbar"><a className="brand" href="#top"><WMark/><span>WOLVEX<span className="brand-dot">.</span>VIP</span></a><nav className="topnav"><button className={create?'active':''} type="button" onClick={()=>{setMode('create');setPassword('');clearFeedback();}}>Create account</button><button className={!create?'active':''} type="button" onClick={()=>{setMode('login');setPassword('');clearFeedback();}}>Log in</button></nav><span className="topbar-note">PRIVATE BETA</span></header><section className="hero-layout"><div className="hero-copy-block"><p className="kicker hero-kicker">A NEW DIGITAL CLASS</p><h1 className="hero-title">{create?<>Create a life<br/><span>worth</span> logging<br/><em>into.</em></>:<>Return to a life<br/><span>worth</span> logging<br/><em>into.</em></>}</h1><p className="hero-copy">One identity for social, work, creation, learning and the next generation of AI.</p></div><aside className="access-area"><div className="access-header"><span className="access-index">01</span><span>{create?'CREATE YOUR IDENTITY':'ENTER YOUR IDENTITY'}</span></div><div className="login-module auth-module"><div className="module-topline"><span>{create?'NEW ACCOUNT':'SECURE ACCESS'}</span><span className="signal"><i/> LIVE</span></div><h2>{create?<>Begin<br/><span>here.</span></>:<>Welcome<br/><span>back.</span></>}</h2><p>{create?'Create your account first. Then enter WOLVEX with your new identity.':'Sign in with the account you created.'}</p><form className="auth-form" onSubmit={submitAuth}><label><span>Email address</span><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required/></label><label><span>Password</span><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Minimum 8 characters" autoComplete={create?'new-password':'current-password'} minLength={8} required/></label><button className="google-cta primary-auth-button" type="submit" disabled={loading}><span>{loading?'Please wait…':create?'Create account':'Log in'}</span><span className="cta-arrow">↗</span></button></form><div className="auth-or"><span>OR</span></div><button className="google-cta google-secondary" type="button" onClick={google} disabled={loading}><GoogleIcon/><span>{create?'Create with Google':'Continue with Google'}</span><span className="cta-arrow">↗</span></button>{message&&<p className="auth-message">{message}</p>}{error&&<p className="error">{error}</p>}<div className="auth-switch">{create?<span>Already have an account? <button type="button" onClick={()=>setMode('login')}>Log in</button></span>:<span>New to WOLVEX? <button type="button" onClick={()=>setMode('create')}>Create account</button></span>}</div><div className="module-foot"><span>ENCRYPTED SESSION</span><span>•</span><span>SUPABASE AUTH</span></div></div></aside></section><section className="lower-strip"><div className="strip-label">THE ECOSYSTEM</div><div className="strip-items"><span>Social</span><span>Freelance</span><span>Creator</span><span>Education</span><span>AI</span><span>Developer</span></div></section><footer className="site-footer"><span>WOLVEX<span className="brand-dot">.</span>VIP</span><span>Exclusive by design.</span><span>© 2026</span></footer></main>;
}
createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
