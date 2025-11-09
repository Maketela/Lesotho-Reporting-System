import React, { useState } from 'react';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../../firebase';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api';

export default function Register() {
  const [name, setName] = useState('');
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [role,setRole] = useState('student');
  const [error,setError] = useState('');
  const nav = useNavigate();

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      // Create account in Firebase
      await createUserWithEmailAndPassword(auth, email, password);

      // Save role + profile to backend
      await api('/api/auth/register-profile','POST',{ role, profile:{ name } });

      // Let AutoRedirect in App.js handle sending user to dashboard
      nav('/');
    } catch(e) {
      console.error("❌ Registration error:", e);
      if (e.code === "auth/email-already-in-use") {
        setError("Email already registered. Please log in.");
      } else if (e.code === "auth/weak-password") {
        setError("Password should be at least 6 characters.");
      } else {
        setError(e.message);
      }
    }
  };

  return (
    <div className="container grid" style={{maxWidth:480}}>
      <div className="card">
        <h2>Create Account</h2>
        {error && <div className="notice">{String(error)}</div>}
        <form onSubmit={onSubmit} className="grid">
          <input placeholder="Full Name" value={name} onChange={e=>setName(e.target.value)} required/>
          <input placeholder="Email" type="email" value={email} onChange={e=>setEmail(e.target.value)} required/>
          <input placeholder="Password" type="password" value={password} onChange={e=>setPassword(e.target.value)} required/>
          
          <select value={role} onChange={e=>setRole(e.target.value)}>
            <option value="student">Student</option>
            <option value="institution">Institution</option>
            <option value="company">Company</option>
            <option value="admin">Admin</option> {/* ✅ added */}
          </select>
          
          <button type="submit">Register</button>
        </form>
      </div>
    </div>
  );
}
