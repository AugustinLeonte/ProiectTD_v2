import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    changeUserPassword,
    getDebts,
    getExpenses,
    getGroups,
    getUserById,
    updateUserProfile,
    updateUserTheme,
    updateUserPreferences,
} from '../api';
import './MyAccount.css';

function MyAccount() {
    const navigate = useNavigate();
    const [user, setUser] = useState(null);
    const [stats, setStats] = useState({ groups: 0, expenses: 0, debts: 0 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [nameDraft, setNameDraft] = useState('');
    const [emailDraft, setEmailDraft] = useState('');
    const [passwordForm, setPasswordForm] = useState({ current: '', next: '' });
    const [message, setMessage] = useState('');
    const [currency, setCurrency] = useState('RON');
    const [theme, setTheme] = useState('light');

    useEffect(() => {
        const saved = localStorage.getItem('splitmate_user');
        if (!saved) {
            navigate('/register');
            return;
        }

        let parsedUser = null;
        try {
            const parsed = JSON.parse(saved);
            parsedUser = parsed;
            setUser(parsed);
            setNameDraft(parsed.username || '');
            setEmailDraft(parsed.email || '');
            if (parsed.preferredCurrency) setCurrency(parsed.preferredCurrency);
            if (parsed.theme) setTheme(parsed.theme);
        } catch {
            localStorage.removeItem('splitmate_user');
            navigate('/register');
            return;
        }

        loadStats();
        loadProfile(parsedUser?.id);
    }, [navigate]);

    async function loadProfile(userId) {
        if (!userId) return;
        try {
            const profile = await getUserById(userId);
            setUser(profile);
            setNameDraft(profile.username || '');
            setEmailDraft(profile.email || '');
            if (profile.preferredCurrency) setCurrency(profile.preferredCurrency);
            if (profile.theme) setTheme(profile.theme);
            localStorage.setItem('splitmate_user', JSON.stringify(profile));
            
            // Sync theme visual class
            if (profile.theme === 'dark') {
                document.body.classList.add('dark-mode');
            } else {
                document.body.classList.remove('dark-mode');
            }
        } catch {
            // Keep local user as fallback when API profile endpoint fails.
        }
    }

    async function loadStats() {
        setLoading(true);
        setError('');
        try {
            const [groups, expenses, debts] = await Promise.all([
                getGroups(),
                getExpenses(),
                getDebts(),
            ]);
            setStats({
                groups: groups.length,
                expenses: expenses.length,
                debts: debts.length,
            });
        } catch {
            setError('Nu am putut încărca statisticile contului.');
        } finally {
            setLoading(false);
        }
    }

    const completion = useMemo(() => {
        if (!user) return 0;
        let score = 40;
        if (user.username) score += 20;
        if (user.email) score += 20;
        if (stats.groups > 0) score += 10;
        if (stats.expenses > 0) score += 10;
        return Math.min(score, 100);
    }, [user, stats]);

    const saveProfile = async () => {
        if (!user) return;
        setError('');
        setMessage('');

        if (!nameDraft.trim() || !emailDraft.trim()) {
            setError('Numele și email-ul sunt obligatorii.');
            return;
        }

        try {
            const updated = await updateUserProfile(user.id, {
                username: nameDraft.trim(),
                email: emailDraft.trim(),
            });
            const merged = { ...user, ...updated };
            localStorage.setItem('splitmate_user', JSON.stringify(merged));
            setUser(merged);
            setMessage('Profilul a fost actualizat în baza de date.');
        } catch (err) {
            setError(err.message || 'Nu s-a putut actualiza profilul.');
        }
    };

    const changePassword = async () => {
        if (!user) return;
        setError('');
        setMessage('');
        if (!passwordForm.current || !passwordForm.next) {
            setError('Completează parola curentă și parola nouă.');
            return;
        }
        if (passwordForm.next.length < 6) {
            setError('Parola nouă trebuie să aibă minim 6 caractere.');
            return;
        }
        try {
            await changeUserPassword(user.id, {
                currentPassword: passwordForm.current,
                newPassword: passwordForm.next,
            });
            setPasswordForm({ current: '', next: '' });
            setMessage('Parola a fost actualizată în baza de date.');
        } catch (err) {
            setError(err.message || 'Nu s-a putut actualiza parola.');
        }
    };

    const savePreferences = async () => {
        if (!user) return;
        setError('');
        setMessage('');
        try {
            const updated = await updateUserPreferences(user.id, { preferredCurrency: currency });
            const merged = { ...user, ...updated };
            localStorage.setItem('splitmate_user', JSON.stringify(merged));
            setUser(merged);
            setMessage('Preferințele de monedă au fost salvate în baza de date.');
        } catch (err) {
            setError(err.message || 'Nu s-au putut salva preferințele.');
        }
    };

    const toggleTheme = async (newTheme) => {
        if (!user) return;
        setError('');
        setMessage('');
        try {
            const updated = await updateUserTheme(user.id, newTheme);
            const merged = { ...user, ...updated };
            localStorage.setItem('splitmate_user', JSON.stringify(merged));
            setUser(merged);
            setTheme(newTheme);
            if (newTheme === 'dark') {
                document.body.classList.add('dark-mode');
            } else {
                document.body.classList.remove('dark-mode');
            }
            setMessage(`Tema ${newTheme === 'dark' ? 'întunecată' : 'luminoasă'} a fost activată și salvată.`);
        } catch (err) {
            setError(err.message || 'Nu s-a putut schimba tema.');
        }
    };

    const copyToClipboard = (text) => {
        if (!text) return;
        navigator.clipboard.writeText(text);
        setMessage('ID-ul tău unic a fost copiat în clipboard!');
        setTimeout(() => setMessage(''), 3000);
    };

    const logoutEverywhere = () => {
        localStorage.removeItem('splitmate_user');
        navigate('/');
    };

    return (
        <div className="account">
            <header className="account-header">
                <div>
                    <h1>My Account</h1>
                    <p>Gestionează profilul, securitatea și preferințele tale.</p>
                </div>
                <div className="account-header-actions">
                    <Link to="/bank-cards" className="account-btn account-btn--ghost">Bank Cards</Link>
                    <Link to="/dashboard" className="account-btn account-btn--ghost">Dashboard</Link>
                    <button onClick={logoutEverywhere} className="account-btn">Ieși</button>
                </div>
            </header>

            <main className="account-main">
                {message && <div className="account-message">{message}</div>}
                {error && <div className="account-error">{error}</div>}

                <section className="account-card">
                    <h2>Identitate SplitMate</h2>
                    <div style={{
                        background: 'var(--bg-tertiary)',
                        padding: '1.2rem',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border-color)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                    }}>
                        <div>
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                ID Unic de Partajare (Nu poate fi modificat)
                            </span>
                            <strong style={{ fontSize: '1.4rem', color: 'var(--accent-primary)', fontFamily: 'Outfit, sans-serif' }}>
                                {user?.uniqueId || 'Fără ID'}
                            </strong>
                        </div>
                        <button 
                            className="account-btn" 
                            style={{ margin: 0, padding: '0.5rem 1rem', fontSize: '0.85rem' }}
                            onClick={() => copyToClipboard(user?.uniqueId)}
                        >
                            Copiază ID
                        </button>
                    </div>
                </section>

                <section className="account-card">
                    <h2>Profil</h2>
                    <label>
                        <span>Nume utilizator</span>
                        <input value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} />
                    </label>
                    <label>
                        <span>Email</span>
                        <input type="email" value={emailDraft} onChange={(e) => setEmailDraft(e.target.value)} />
                    </label>
                    <button onClick={saveProfile} className="account-btn">Salvează profilul</button>
                </section>

                <section className="account-card">
                    <h2>Aspect & Tematică</h2>
                    <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                        <button 
                            className={`account-btn ${theme === 'light' ? 'account-btn--primary' : 'account-btn--ghost'}`}
                            style={{ flex: 1, margin: 0 }}
                            onClick={() => toggleTheme('light')}
                        >
                            ☀️ Light Mode
                        </button>
                        <button 
                            className={`account-btn ${theme === 'dark' ? 'account-btn--primary' : 'account-btn--ghost'}`}
                            style={{ flex: 1, margin: 0 }}
                            onClick={() => toggleTheme('dark')}
                        >
                            🌙 Dark Mode
                        </button>
                    </div>
                </section>

                <section className="account-card">
                    <h2>Securitate</h2>
                    <label>
                        <span>Parola curentă</span>
                        <input
                            type="password"
                            value={passwordForm.current}
                            onChange={(e) => setPasswordForm({ ...passwordForm, current: e.target.value })}
                        />
                    </label>
                    <label>
                        <span>Parola nouă</span>
                        <input
                            type="password"
                            value={passwordForm.next}
                            onChange={(e) => setPasswordForm({ ...passwordForm, next: e.target.value })}
                        />
                    </label>
                    <button onClick={changePassword} className="account-btn">Schimbă parola</button>
                </section>

                <section className="account-card">
                    <h2>Monedă Implicită</h2>
                    <label>
                        <span>Selectează moneda preferată pentru conversie (Curs BNR)</span>
                        <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                            <option value="RON">RON (Lei Românești)</option>
                            <option value="EUR">EUR (€ Euro)</option>
                            <option value="USD">USD ($ Dolari Americani)</option>
                            <option value="GBP">GBP (£ Lire Sterline)</option>
                        </select>
                    </label>
                    <button onClick={savePreferences} className="account-btn">Salvează preferințele</button>
                </section>

                <section className="account-card">
                    <h2>Status cont</h2>
                    {loading ? (
                        <p className="account-muted">Se încarcă statisticile...</p>
                    ) : (
                        <div className="account-stats">
                            <div><strong>{stats.groups}</strong><span>grupuri</span></div>
                            <div><strong>{stats.expenses}</strong><span>cheltuieli</span></div>
                            <div><strong>{stats.debts}</strong><span>datorii</span></div>
                        </div>
                    )}
                    <div className="account-progress">
                        <div style={{ width: `${completion}%` }} />
                    </div>
                    <p className="account-muted">Profil completat: {completion}%</p>
                </section>
            </main>
        </div>
    );
}

export default MyAccount;
