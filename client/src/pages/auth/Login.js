import React, { useState } from 'react';
import { signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../../firebase';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api';

export default function Login() {
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [error,setError] = useState('');
  const [info,setInfo] = useState('');
  const [remaining, setRemaining] = useState(3);
  const nav = useNavigate();

  const keyFor = (em) => `loginAttempts:${(em || '').trim().toLowerCase()}`;
  const getAttempts = (em) => {
    try { return Math.max(0, Number(localStorage.getItem(keyFor(em)) || 0)); } catch { return 0; }
  };
  const setAttempts = (em, n) => {
    try { localStorage.setItem(keyFor(em), String(n)); } catch {}
    setRemaining(Math.max(0, 3 - n));
  };

  // Keep remaining attempts in sync when email changes
  React.useEffect(() => {
    setRemaining(Math.max(0, 3 - getAttempts(email)));
  }, [email]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    // Enforce max 3 failed attempts before forcing reset
    const currentAttempts = getAttempts(email);
    if (currentAttempts >= 3) {
      setError('Too many failed attempts. Please reset your password.');
      return;
    }
    try {
      // Login with Firebase
      const { user } = await signInWithEmailAndPassword(auth, email, password);

      // Fetch user profile from backend
      const me = await api('/api/auth/me');
      console.log("🔎 User after login:", me.user);

      const role = me.user?.role;
      if (!role) {
        setError("No role assigned. Please contact admin.");
        return;
      }

      // Reset attempts on successful login
      setAttempts(email, 0);

      // Redirect based on role
      if (role === 'student') nav('/student');
      else if (role === 'institution') nav('/institution');
      else if (role === 'company') nav('/company');
      else if (role === 'admin') nav('/admin');
      else nav('/');
    } catch(e) {
      console.error("❌ Login error:", e);
      if (e.code === "auth/wrong-password") {
        setError("Incorrect password.");
      } else if (e.code === "auth/user-not-found") {
        setError("No account found with this email.");
      } else {
        setError(e.message);
      }
      // Count a failed attempt
      const next = Math.min(99, getAttempts(email) + 1);
      setAttempts(email, next);
      if (next >= 3) {
        setInfo('You have reached the maximum attempts. Please use "Forgot password?" to reset.');
      }
    }
  };

  const onForgotPassword = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!email) {
      setError('Enter your email above, then click "Forgot password?"');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email, {
        url: `${window.location.origin}/reset-password`,
        handleCodeInApp: false,
      });
      // Optionally reset attempts after initiating reset
      setAttempts(email, 0);
      // Redirect to reset password page with success message
      nav('/reset-password?email=' + encodeURIComponent(email) + '&sent=true');
    } catch (e) {
      console.error('❌ Password reset error:', e);
      if (e.code === 'auth/user-not-found') {
        setError('No account found with this email.');
      } else if (e.code === 'auth/invalid-email') {
        setError('Invalid email address.');
      } else {
        setError(e.message || 'Failed to send reset email. Please try again.');
      }
    }
  };

  return (
    <div className="container grid" style={{maxWidth:480}}>
      <div className="card">
        <h2>Login</h2>
        {error && <div className="notice">{String(error)}</div>}
        {info && !error && <div className="notice success">{String(info)}</div>}
        <form onSubmit={onSubmit} className="grid">
          <input placeholder="Email" type="email" value={email} onChange={e=>setEmail(e.target.value)} required/>
          <input placeholder="Password" type="password" value={password} onChange={e=>setPassword(e.target.value)} required/>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', gap:8, flexWrap:'wrap' }}>
            <button type="submit">Login</button>
            <button type="button" className="btn-text" onClick={onForgotPassword}>Forgot password?</button>
          </div>
          <small style={{ color:'#9aa4bf' }}>Remaining attempts: {remaining}</small>
        </form>
      </div>
    </div>
  );
}
