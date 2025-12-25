import React, { useState } from 'react';
import { supabase } from '../supabaseClient';
import { Activity, Mail, Lock, ArrowRight } from 'lucide-react';

export default function Login() {
    const [loading, setLoading] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isSignUp, setIsSignUp] = useState(false);
    const [msg, setMsg] = useState('');

    const handleAuth = async (e) => {
        e.preventDefault();
        setLoading(true);
        setMsg('');

        try {
            if (isSignUp) {
                const { error } = await supabase.auth.signUp({ email, password });
                if (error) throw error;
                setMsg('Check your email for the confirmation link!');
            } else {
                const { error } = await supabase.auth.signInWithPassword({ email, password });
                if (error) throw error;
            }
        } catch (error) {
            setMsg(error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{
            minHeight: '100vh',
            background: '#F5F7FA',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
        }}>
            <div style={{
                background: 'white',
                padding: '50px',
                borderRadius: '24px',
                boxShadow: '0 20px 40px rgba(0,0,0,0.05)',
                width: '100%',
                maxWidth: '450px',
                textAlign: 'center'
            }}>
                <div style={{
                    width: '60px', height: '60px', background: '#FFF0E6', borderRadius: '50%',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: '#FF4D00', margin: '0 auto 20px auto'
                }}>
                    <Activity size={32} />
                </div>

                <h1 style={{ fontSize: '32px', fontWeight: '900', color: '#1a1a1a', marginBottom: '10px' }}>
                    {isSignUp ? 'Create Account' : 'Welcome Back'}
                </h1>
                <p style={{ color: '#888', marginBottom: '40px' }}>
                    {isSignUp ? 'Join the movement today' : 'Sign in to continue your progress'}
                </p>

                <form onSubmit={handleAuth}>
                    <div style={{ marginBottom: '20px', textAlign: 'left' }}>
                        <label style={{ display: 'block', fontSize: '12px', fontWeight: 'bold', color: '#666', marginBottom: '8px', letterSpacing: '1px' }}>EMAIL</label>
                        <div style={{ position: 'relative' }}>
                            <Mail size={20} color="#ccc" style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)' }} />
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="you@example.com"
                                style={{ width: '100%', padding: '16px 16px 16px 48px', borderRadius: '12px', border: '1px solid #eee', fontSize: '16px', outline: 'none', fontWeight: '500' }}
                                required
                            />
                        </div>
                    </div>

                    <div style={{ marginBottom: '30px', textAlign: 'left' }}>
                        <label style={{ display: 'block', fontSize: '12px', fontWeight: 'bold', color: '#666', marginBottom: '8px', letterSpacing: '1px' }}>PASSWORD</label>
                        <div style={{ position: 'relative' }}>
                            <Lock size={20} color="#ccc" style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)' }} />
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                style={{ width: '100%', padding: '16px 16px 16px 48px', borderRadius: '12px', border: '1px solid #eee', fontSize: '16px', outline: 'none', fontWeight: '500' }}
                                required
                            />
                        </div>
                    </div>

                    {msg && <div style={{ marginBottom: '20px', color: '#FF4D00', fontSize: '14px', fontWeight: 'bold', background: '#FFF0E6', padding: '10px', borderRadius: '8px' }}>{msg}</div>}

                    <button disabled={loading} style={{
                        width: '100%', padding: '16px', borderRadius: '12px', border: 'none',
                        background: '#FF4D00', color: 'white', fontSize: '16px', fontWeight: 'bold',
                        cursor: loading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
                        opacity: loading ? 0.7 : 1, transition: 'all 0.2s'
                    }}>
                        {loading ? 'Processing...' : (isSignUp ? 'Sign Up' : 'Login')}
                        {!loading && <ArrowRight size={20} />}
                    </button>
                </form>

                <div style={{ marginTop: '30px', fontSize: '14px', color: '#666' }}>
                    {isSignUp ? 'Already have an account?' : "Don't have an account?"} <span onClick={() => setIsSignUp(!isSignUp)} style={{ color: '#FF4D00', fontWeight: 'bold', cursor: 'pointer', marginLeft: '5px' }}>{isSignUp ? 'Log In' : 'Sign Up'}</span>
                </div>
            </div>
        </div>
    );
}
