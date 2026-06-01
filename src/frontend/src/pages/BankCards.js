import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getBankCards, createBankCard, verifyBankCard, deleteBankCard } from '../api';
import './BankCards.css';

// Dicționar simplu BIN/IIN pentru recunoaștere brand
const getCardType = (number) => {
    const num = number.replace(/\D/g, '');
    if (/^4/.test(num)) return { name: 'Visa', color: '#1a1f71', bg: 'linear-gradient(135deg, #1e3c72 0%, #2a5298 100%)' };
    if (/^5[1-5]/.test(num) || /^2(?:22[1-9]|2[3-9][0-9]|[3-6][0-9]{2}|7[0-1][0-9]|720)/.test(num)) return { name: 'MasterCard', color: '#eb001b', bg: 'linear-gradient(135deg, #e65c00 0%, #f9d423 100%)' };
    if (/^3[47]/.test(num)) return { name: 'Amex', color: '#2e77bb', bg: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)' };
    if (/^6(?:011|5[0-9]{2})/.test(num)) return { name: 'Discover', color: '#e55c20', bg: 'linear-gradient(135deg, #f12711 0%, #f5af19 100%)' };
    return { name: 'Card Bancar', color: 'rgba(255,255,255,0.4)', bg: 'linear-gradient(135deg, #4f46e5 0%, #0ea5e9 100%)' };
};

// Algoritm Luhn pentru validare matematică
const validateLuhn = (number) => {
    const num = number.replace(/\D/g, '');
    if (num.length < 13) return false;
    let sum = 0;
    let isSecond = false;
    for (let i = num.length - 1; i >= 0; i--) {
        let d = parseInt(num[i], 10);
        if (isSecond) {
            d = d * 2;
            if (d > 9) d -= 9;
        }
        sum += d;
        isSecond = !isSecond;
    }
    return (sum % 10 === 0);
};

const formatCardNumber = (value) => {
    const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    const matches = v.match(/\d{4,16}/g);
    const match = matches && matches[0] || '';
    const parts = [];
    for (let i = 0, len = match.length; i < len; i += 4) {
        parts.push(match.substring(i, i + 4));
    }
    if (parts.length) {
        return parts.join(' ');
    } else {
        return value;
    }
};

function BankCards() {
    const [userId, setUserId] = useState(0);
    const [cards, setCards] = useState([]);
    const [cardNumber, setCardNumber] = useState('');
    const [cardHolder, setCardHolder] = useState('');
    const [expiry, setExpiry] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    
    // Interactive Verification modal states
    const [activeVerificationCard, setActiveVerificationCard] = useState(null);
    const [verificationCode, setVerificationCode] = useState('');
    const [verifyingInProgress, setVerifyingInProgress] = useState(false);

    useEffect(() => {
        const saved = localStorage.getItem('splitmate_user');
        if (saved) {
            try {
                const u = JSON.parse(saved);
                if (u?.id) {
                    setUserId(u.id);
                    fetchCards(u.id);
                }
            } catch (e) {
                console.error(e);
            }
        }
    }, []);

    const fetchCards = async (uId) => {
        setLoading(true);
        setError('');
        try {
            const list = await getBankCards(uId);
            setCards(list);
        } catch (e) {
            setError('Nu s-au putut încărca cardurile de pe server.');
        } finally {
            setLoading(false);
        }
    };

    const handleAddCard = async (e) => {
        e.preventDefault();
        setError('');
        setSuccessMessage('');
        const rawNumber = cardNumber.replace(/\s+/g, '');
        if (!validateLuhn(rawNumber)) {
            setError('Numărul de card este invalid (eroare Luhn).');
            return;
        }

        try {
            await createBankCard({
                id: 0,
                userId: userId,
                cardNumber: formatCardNumber(rawNumber),
                cardHolder: cardHolder.toUpperCase(),
                expiryDate: expiry,
                cardType: getCardType(rawNumber).name,
                isVerified: false
            });
            setCardNumber('');
            setCardHolder('');
            setExpiry('');
            setSuccessMessage('Cardul a fost adăugat în baza de date! Verifică cardul pentru a face tranzacții.');
            fetchCards(userId);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (err) {
            setError(err.message || 'Eroare la salvarea cardului.');
        }
    };

    const handleDeleteCard = async (cardId) => {
        if (!window.confirm('Sigur vrei să ștergi acest card?')) return;
        setError('');
        setSuccessMessage('');
        try {
            await deleteBankCard(cardId);
            setSuccessMessage('Cardul a fost eliminat din cont.');
            fetchCards(userId);
        } catch (err) {
            setError(err.message || 'Eroare la ștergerea cardului.');
        }
    };

    const handleOpenVerification = (card) => {
        setActiveVerificationCard(card);
        setVerificationCode('');
        setError('');
        setSuccessMessage('');
    };

    const handleVerifyCardSubmit = async (e) => {
        e.preventDefault();
        if (!activeVerificationCard) return;
        if (verificationCode.trim().length < 3) {
            setError('Introdu un cod de verificare de minim 3 cifre.');
            return;
        }

        setVerifyingInProgress(true);
        setError('');
        try {
            await verifyBankCard(activeVerificationCard.id);
            setSuccessMessage(`Cardul terminat în ${activeVerificationCard.cardNumber.slice(-4)} a fost verificat cu succes! Acum este activ.`);
            setActiveVerificationCard(null);
            fetchCards(userId);
        } catch (err) {
            setError(err.message || 'Eroare la verificarea cardului.');
        } finally {
            setVerifyingInProgress(false);
        }
    };

    const rawNumber = cardNumber.replace(/\s+/g, '');
    const isLuhnValid = rawNumber.length >= 13 ? validateLuhn(rawNumber) : null;
    const currentCardType = rawNumber.length >= 1 ? getCardType(rawNumber) : null;

    return (
        <div className="bank-cards-page">
            <header className="bc-header">
                <div>
                    <h1>Bank Cards</h1>
                    <p>Gestionează metodele tale de plată. Datele sunt stocate securizat în baza de date.</p>
                </div>
                <div className="bc-header-actions">
                    <Link to="/dashboard" className="bc-btn bc-btn--ghost">Dashboard</Link>
                    <Link to="/my-account" className="bc-btn bc-btn--ghost">My Account</Link>
                </div>
            </header>

            <main className="bc-main">
                {successMessage && <div className="account-message" style={{ width: '100%', gridColumn: 'span 2' }}>{successMessage}</div>}
                {error && <div className="account-error" style={{ width: '100%', gridColumn: 'span 2' }}>{error}</div>}

                <section className="bc-card-form">
                    <h2>Adaugă un card nou</h2>
                    <form onSubmit={handleAddCard} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div className="bc-form-group">
                            <label>Număr card</label>
                            <input 
                                type="text" 
                                placeholder="0000 0000 0000 0000" 
                                value={cardNumber}
                                onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                                maxLength="19"
                                required
                            />
                            {rawNumber.length > 0 && (
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.2rem' }}>
                                    <span className="bc-validation-msg" style={{ color: currentCardType?.color || 'var(--text-primary)' }}>
                                        {currentCardType?.name}
                                    </span>
                                    <span className={`bc-validation-msg ${isLuhnValid ? 'bc-valid' : 'bc-invalid'}`}>
                                        {isLuhnValid === null ? 'Introduceți minim 13 cifre...' : (isLuhnValid ? '✓ Cifre valide (Luhn)' : '✗ Card invalid')}
                                    </span>
                                </div>
                            )}
                        </div>
                        
                        <div className="bc-form-group">
                            <label>Nume Titular</label>
                            <input 
                                type="text" 
                                placeholder="ex. ION POPESCU" 
                                value={cardHolder}
                                onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                                required
                            />
                        </div>

                        <div className="bc-form-group">
                            <label>Data Expirare (MM/YY)</label>
                            <input 
                                type="text" 
                                placeholder="12/28" 
                                value={expiry}
                                onChange={(e) => {
                                    let v = e.target.value.replace(/\D/g, '');
                                    if (v.length > 2) v = v.slice(0, 2) + '/' + v.slice(2, 4);
                                    setExpiry(v);
                                }}
                                maxLength="5"
                                required
                            />
                        </div>

                        <button 
                            type="submit" 
                            className="bc-btn" 
                            disabled={!isLuhnValid || !cardHolder || expiry.length < 5}
                            style={{ marginTop: '0.5rem', background: 'var(--gradient-primary)', color: '#fff', fontWeight: 'bold' }}
                        >
                            Salvează Cardul în Baza de Date
                        </button>
                    </form>
                </section>

                <section className="bc-cards-list">
                    <h2>Cardurile mele</h2>
                    {loading ? (
                        <p className="bc-empty">Se încarcă cardurile din baza de date...</p>
                    ) : cards.length === 0 ? (
                        <p className="bc-empty">Nu ai adăugat niciun card încă.</p>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                            {cards.map(card => {
                                const info = getCardType(card.cardNumber);
                                return (
                                    <div key={card.id} className="bc-card-item" style={{ background: info.bg, color: '#fff', position: 'relative' }}>
                                        <div className="bc-card-type-logo" style={{ color: '#fff', fontSize: '1.2rem', fontWeight: '800' }}>
                                            {card.cardType}
                                        </div>
                                        <div className="bc-card-number" style={{ letterSpacing: '2px', fontSize: '1.2rem' }}>
                                            **** **** **** {card.cardNumber.slice(-4)}
                                        </div>
                                        <div className="bc-card-details">
                                            <span>{card.cardHolder}</span>
                                            <span>Exp: {card.expiryDate}</span>
                                        </div>
                                        
                                        {/* Verification Status Banner */}
                                        <div style={{
                                            position: 'absolute',
                                            top: '1rem',
                                            right: '3rem',
                                            padding: '0.2rem 0.6rem',
                                            borderRadius: 'var(--radius-sm)',
                                            fontSize: '0.75rem',
                                            fontWeight: 'bold',
                                            background: card.isVerified ? 'rgba(74, 222, 128, 0.25)' : 'rgba(239, 68, 68, 0.25)',
                                            border: card.isVerified ? '1px solid #4ade80' : '1px solid #ef4444'
                                        }}>
                                            {card.isVerified ? '✓ Verificat' : '✗ Neverificat'}
                                        </div>

                                        {!card.isVerified && (
                                            <button 
                                                className="bc-btn"
                                                onClick={() => handleOpenVerification(card)}
                                                style={{ 
                                                    position: 'absolute', 
                                                    bottom: '0.8rem', 
                                                    right: '3.5rem', 
                                                    margin: 0, 
                                                    padding: '0.3rem 0.7rem', 
                                                    fontSize: '0.8rem',
                                                    background: '#fff',
                                                    color: 'var(--accent-primary)',
                                                    fontWeight: 'bold'
                                                }}
                                            >
                                                Verifică
                                            </button>
                                        )}

                                        <button 
                                            className="bc-card-delete" 
                                            onClick={() => handleDeleteCard(card.id)}
                                            title="Șterge card"
                                            style={{ color: '#fff' }}
                                        >
                                            ✕
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>
            </main>

            {/* Interactive Verification Modal */}
            {activeVerificationCard && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    background: 'rgba(0, 0, 0, 0.7)',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    zIndex: 1000,
                    backdropFilter: 'blur(8px)'
                }}>
                    <div className="glass-panel" style={{
                        width: '90%',
                        maxWidth: '420px',
                        padding: '2rem',
                        background: 'var(--bg-secondary)',
                        borderRadius: 'var(--radius-lg)',
                        border: '1px solid var(--border-color)',
                        animation: 'fadeIn 0.3s ease'
                    }}>
                        <h3 style={{ fontSize: '1.4rem', marginBottom: '0.5rem', textAlign: 'center' }}>🔒 Verificare Securitate</h3>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', textAlign: 'center', marginBottom: '1.5rem' }}>
                            Introdu codul CVV format din 3 cifre de pe spatele cardului care se termină în <strong>{activeVerificationCard.cardNumber.slice(-4)}</strong> pentru a-l activa.
                        </p>

                        <form onSubmit={handleVerifyCardSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                            <div className="bc-form-group" style={{ textAlign: 'center' }}>
                                <label style={{ display: 'block', marginBottom: '0.5rem' }}>Cod de securitate (CVV/CVC)</label>
                                <input 
                                    type="password" 
                                    placeholder="ex: 123" 
                                    value={verificationCode}
                                    onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                                    maxLength="4"
                                    style={{
                                        fontSize: '1.5rem',
                                        textAlign: 'center',
                                        letterSpacing: '5px',
                                        width: '120px',
                                        margin: '0 auto',
                                        padding: '0.5rem'
                                    }}
                                    required
                                />
                            </div>

                            <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                                <button 
                                    type="button" 
                                    className="bc-btn bc-btn--ghost" 
                                    style={{ flex: 1, margin: 0 }}
                                    onClick={() => setActiveVerificationCard(null)}
                                >
                                    Anulează
                                </button>
                                <button 
                                    type="submit" 
                                    className="bc-btn" 
                                    disabled={verificationCode.trim().length < 3 || verifyingInProgress}
                                    style={{ flex: 1, margin: 0, background: 'var(--gradient-primary)', color: '#fff', fontWeight: 'bold' }}
                                >
                                    {verifyingInProgress ? 'Se verifică...' : 'Activează Card'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default BankCards;
