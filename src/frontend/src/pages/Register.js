import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createUser } from '../api';
import './Register.css';

function Register() {
    const navigate = useNavigate();
    const [form, setForm] = useState({ username: '', email: '', password: '', confirmPassword: '' });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [registeredUser, setRegisteredUser] = useState(null);

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!form.username.trim() || !form.email.trim() || !form.password || !form.confirmPassword) {
            setError('Completează toate câmpurile.');
            return;
        }

        if (form.password.length < 6) {
            setError('Parola trebuie să aibă minim 6 caractere.');
            return;
        }

        if (form.password !== form.confirmPassword) {
            setError('Parolele nu coincid.');
            return;
        }

        const email = form.email.trim();
        const simpleEmailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!simpleEmailRegex.test(email)) {
            setError('Email invalid.');
            return;
        }

        setLoading(true);
        try {
            const user = await createUser({
                id: 0,
                username: form.username.trim(),
                email,
                password: form.password,
                groups: [],
            });
            // Salvăm user-ul în localStorage ca "sesiune" simplă
            localStorage.setItem('splitmate_user', JSON.stringify(user));
            setRegisteredUser(user);
        } catch (err) {
            setError(err.message || 'Nu s-a putut crea contul.');
        } finally {
            setLoading(false);
        }
    };

    const copyToClipboard = (text) => {
        navigator.clipboard.writeText(text);
        alert('Copiat în clipboard: ' + text);
    };

    if (registeredUser) {
        return (
            <div className="register-page">
                <div className="register-card" style={{ textAlign: 'center', transform: 'scale(1)', transition: 'all 0.3s ease' }}>
                    <div style={{ fontSize: '4.5rem', marginBottom: '1rem', animation: 'bounce 1s infinite' }}>🎉</div>
                    <h1 style={{ marginBottom: '0.5rem', color: 'var(--text-primary)' }}>Bun venit, {registeredUser.username}!</h1>
                    <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>
                        Contul tău a fost creat cu succes.
                    </p>
                    
                    <div style={{
                        background: 'var(--bg-tertiary)',
                        padding: '1.5rem',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border-color)',
                        marginBottom: '2.5rem',
                        position: 'relative'
                    }}>
                        <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '0.5rem' }}>
                            ID-ul tău unic SplitMate:
                        </span>
                        <strong 
                            onClick={() => copyToClipboard(registeredUser.uniqueId)}
                            style={{ 
                                fontSize: '2rem', 
                                color: 'var(--accent-primary)', 
                                display: 'inline-block', 
                                fontFamily: 'Outfit, sans-serif',
                                cursor: 'pointer',
                                background: 'rgba(79, 70, 229, 0.08)',
                                padding: '0.2rem 1rem',
                                borderRadius: 'var(--radius-sm)',
                                border: '1px dashed var(--accent-primary)'
                            }}
                            title="Apasă pentru a copia"
                        >
                            {registeredUser.uniqueId}
                        </strong>
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.75rem' }}>
                            Trimite acest ID prietenilor tăi pentru a te putea adăuga cu ușurință în grupuri! (Apasă pe ID pentru a-l copia).
                        </p>
                    </div>

                    <button 
                        onClick={() => navigate('/dashboard')} 
                        className="register-btn"
                        style={{ width: '100%', background: 'var(--gradient-primary)', color: '#fff', fontWeight: 'bold' }}
                    >
                        Mergi la Dashboard →
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="register-page">
            <div className="register-card">
                <Link to="/" className="register-back">← Înapoi</Link>
                <h1>Creează un cont</h1>
                <p className="register-sub">Gratuit. Durează 30 de secunde.</p>

                <form onSubmit={handleSubmit} className="register-form">
                    <label>
                        <span>Nume utilizator</span>
                        <input
                            type="text"
                            name="username"
                            value={form.username}
                            onChange={handleChange}
                            placeholder="ex: luca"
                            autoComplete="username"
                        />
                    </label>
                    <label>
                        <span>Email</span>
                        <input
                            type="email"
                            name="email"
                            value={form.email}
                            onChange={handleChange}
                            placeholder="ex: luca@email.com"
                            autoComplete="email"
                        />
                    </label>
                    <label>
                        <span>Parolă</span>
                        <input
                            type={showPassword ? 'text' : 'password'}
                            name="password"
                            value={form.password}
                            onChange={handleChange}
                            placeholder="minim 6 caractere"
                            autoComplete="new-password"
                        />
                    </label>
                    <label>
                        <span>Confirmă parola</span>
                        <input
                            type={showPassword ? 'text' : 'password'}
                            name="confirmPassword"
                            value={form.confirmPassword}
                            onChange={handleChange}
                            placeholder="repetă parola"
                            autoComplete="new-password"
                        />
                    </label>
                    <label>
                        <input
                            type="checkbox"
                            checked={showPassword}
                            onChange={(e) => setShowPassword(e.target.checked)}
                        />{' '}
                        Afișează parola
                    </label>

                    {error && <div className="register-error">{error}</div>}

                    <button type="submit" className="register-btn" disabled={loading}>
                        {loading ? 'Se creează...' : 'Creează cont'}
                    </button>
                </form>

                <p className="register-login">
                    Ai deja cont? <Link to="/login">Conectează-te</Link>
                </p>
            </div>
        </div>
    );
}

export default Register;
