import React, { useState, useEffect, useMemo } from 'react';
import { db } from './firebaseconfig.js';
import {
  collection,
  addDoc,
  doc,
  getDoc,
  setDoc,
  query,
  where,
  getDocs,
  serverTimestamp
} from 'firebase/firestore';
import './style.css';
import heroWallpaper from './background.png';

// ============================================================================
// 1. LIVE CONFIGURATION
// ============================================================================
const CONFIG = {
  businessName: "Let's Develop",
  whatsappNumber: '917765895851',
  replyToEmail: 'shantanu001111@gmail.com',

  // Payment Receiving Settings
  merchantUpiId: 'ss900099@oksbi',
  merchantPayeeName: 'Lets Develop',
  razorpayKeyId: '', // <-- PASTE 'rzp_live_XXXXXXXXXXXX' when Razorpay KYC is active

  // EmailJS Settings (for 6-Digit Email OTP)
  // Paste your IDs from https://dashboard.emailjs.com/
  emailjsServiceId: '',  // e.g., 'service_xxxxxxx'
  emailjsTemplateId: '', // e.g., 'template_xxxxxxx'
  emailjsPublicKey: ''   // e.g., 'xxxxxxxxxxxxxxx'
};

const SERVICES = {
  web: {
    name: 'Website Development',
    price: 9999,
    deliveryDays: 3,
    turnaround: '3 Days Delivery + 2 Updates/Week (1 Year)',
    notesPlaceholder: 'Pages/features needed, reference websites, color preferences, etc.'
  },
  floorplan: {
    name: 'Architectural Floor Plan Design',
    ratePerSqft: 10,
    deliveryDays: 3,
    turnaround: '3 Days Delivery',
    notesPlaceholder: 'Vastu preferences, room count (e.g., 3BHK), parking, setbacks, etc.'
  },
  both: {
    name: 'Website Development + Architectural Floor Plan',
    price: 9999,
    ratePerSqft: 10,
    deliveryDays: 3,
    turnaround: '3 Days Delivery (Website + Floor Plan) + 2 Updates/Wk (1 Yr)',
    notesPlaceholder: 'Website pages/features AND floor plan room count, Vastu preferences, etc.'
  }
};

const ordersCollection = collection(db, 'orders');

// ============================================================================
// HELPERS
// ============================================================================
function getTomorrowDate() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}

function getExpectedDeliveryDate(startDateStr, daysToAdd = 3) {
  const d = startDateStr ? new Date(startDateStr) : new Date();
  d.setDate(d.getDate() + daysToAdd);
  return d.toISOString().split('T')[0];
}

function formatINR(amount) {
  return '₹' + Number(amount).toLocaleString('en-IN');
}

function normalizePhone(value) {
  return (value || '').trim().replace(/^\+91/, '').replace(/\D/g, '');
}

function isValidIndianMobile(value) {
  return /^[6-9]\d{9}$/.test(normalizePhone(value));
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((value || '').trim());
}

function maskEmail(email) {
  if (!email || !email.includes('@')) return '';
  const [local, domain] = email.trim().split('@');
  if (local.length <= 2) {
    return `${local[0]}*@${domain}`;
  }
  if (local.length <= 4) {
    return `${local[0]}${'*'.repeat(local.length - 2)}${local[local.length - 1]}@${domain}`;
  }
  const stars = '*'.repeat(Math.min(local.length - 4, 6));
  return `${local.slice(0, 2)}${stars}${local.slice(-2)}@${domain}`;
}

function generateSixDigitOtp() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================
export default function App() {
  // Mobile menu & modal visibility
  const [navOpen, setNavOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [ordersModalOpen, setOrdersModalOpen] = useState(false);

  // Auth state (Steps: 'phone' | 'register' | 'otp')
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('ld_user') || 'null');
    } catch {
      return null;
    }
  });
  const [authStep, setAuthStep] = useState('phone');
  const [authPhone, setAuthPhone] = useState('');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [pendingAuthUser, setPendingAuthUser] = useState(null);
  const [generatedOtp, setGeneratedOtp] = useState(null); // { code, expiresAt }
  const [otpInput, setOtpInput] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [otpMode, setOtpMode] = useState('live'); // 'live' | 'preview'

  // Booking form state
  const [serviceCategory, setServiceCategory] = useState('web');
  const [websiteType, setWebsiteType] = useState('Business / Corporate Website');
  const [websiteScope, setWebsiteScope] = useState('');
  const [buildingType, setBuildingType] = useState('Residential Building');
  const [plotAreaSqft, setPlotAreaSqft] = useState(1000);
  const [floorPlanScope, setFloorPlanScope] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [startDate, setStartDate] = useState(getTomorrowDate);
  const [projectNotes, setProjectNotes] = useState('');

  // Payment state
  const [pendingBookingData, setPendingBookingData] = useState(null);
  const [payMethod, setPayMethod] = useState('direct_upi');
  const [upiUtrInput, setUpiUtrInput] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);

  // Orders state
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Browser tab title
  useEffect(() => {
    document.title = "Let's Develop";
  }, []);

  // Sync user details into booking form on login
  useEffect(() => {
    if (currentUser) {
      setClientName(currentUser.name || '');
      if (currentUser.phone) setClientPhone(currentUser.phone);
      if (currentUser.email) setClientEmail(currentUser.email);
    }
  }, [currentUser]);

  // Close modals on Escape key
  useEffect(() => {
    const onKeyDown = e => {
      if (e.key === 'Escape') {
        setAuthModalOpen(false);
        setPaymentModalOpen(false);
        setOrdersModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // --------------------------------------------------------------------------
  // Dynamic Price Calculation
  // --------------------------------------------------------------------------
  const activeService = SERVICES[serviceCategory];
  const showWeb = serviceCategory === 'web' || serviceCategory === 'both';
  const showFloorPlan = serviceCategory === 'floorplan' || serviceCategory === 'both';

  const pricing = useMemo(() => {
    const service = SERVICES[serviceCategory];
    if (serviceCategory === 'web') {
      return {
        category: 'web',
        service,
        area: null,
        floorPlanCost: 0,
        total: service.price,
        formulaLabel: 'Fixed Website Price (3 Days Delivery + 2 Updates/Wk for 1 Year)'
      };
    }

    const area = Math.max(100, Number(plotAreaSqft) || 1000);
    const floorPlanCost = area * service.ratePerSqft;

    if (serviceCategory === 'floorplan') {
      return {
        category: 'floorplan',
        service,
        area,
        floorPlanCost,
        total: floorPlanCost,
        formulaLabel: `${area.toLocaleString('en-IN')} sq.ft × ₹${service.ratePerSqft}/sq.ft (3 Days Delivery)`
      };
    }

    const total = service.price + floorPlanCost;
    return {
      category: 'both',
      service,
      area,
      floorPlanCost,
      total,
      formulaLabel: `Website (₹9,999) + Floor Plan (${area.toLocaleString('en-IN')} sq.ft × ₹10 = ${formatINR(floorPlanCost)})`
    };
  }, [serviceCategory, plotAreaSqft]);

  const handleSelectPlan = category => {
    setServiceCategory(category);
    const el = document.getElementById('booking');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  // --------------------------------------------------------------------------
  // Email OTP Sending Helper (via EmailJS REST API)
  // --------------------------------------------------------------------------
  const dispatchEmailOtp = async userObj => {
    const isEmailJsConfigured =
      CONFIG.emailjsServiceId && CONFIG.emailjsTemplateId && CONFIG.emailjsPublicKey;

    if (!isEmailJsConfigured) {
      // Preview fallback until you paste your 3 EmailJS keys in CONFIG
      setGeneratedOtp({
        code: '123456',
        expiresAt: Date.now() + 5 * 60 * 1000
      });
      setOtpMode('preview');
      return;
    }

    const otpCode = generateSixDigitOtp();
    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: CONFIG.emailjsServiceId,
        template_id: CONFIG.emailjsTemplateId,
        user_id: CONFIG.emailjsPublicKey,
        template_params: {
          to_email: userObj.email,
          to_name: userObj.name || 'Customer',
          otp_code: otpCode,
          reply_to: CONFIG.replyToEmail
        }
      })
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText || 'Failed to send OTP email');
    }

    setGeneratedOtp({
      code: otpCode,
      expiresAt: Date.now() + 5 * 60 * 1000
    });
    setOtpMode('live');
  };

  // --------------------------------------------------------------------------
  // Authentication Handlers (Phone Lookup -> Masked Email -> OTP Login)
  // --------------------------------------------------------------------------
  const resetAuthFlow = () => {
    setAuthStep('phone');
    setAuthName('');
    setAuthEmail('');
    setPendingAuthUser(null);
    setGeneratedOtp(null);
    setOtpInput('');
  };

  // Step 1: Look up phone number in Firestore (`users` collection, fallback `orders`)
  const handlePhoneLookup = async e => {
    e.preventDefault();
    const cleanPhone = normalizePhone(authPhone);

    if (!isValidIndianMobile(cleanPhone)) {
      alert('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setAuthLoading(true);
    try {
      let existingUser = null;

      // 1) Check dedicated `users` collection
      const userSnap = await getDoc(doc(db, 'users', cleanPhone));
      if (userSnap.exists()) {
        const data = userSnap.data();
        if (data.email) {
          existingUser = {
            name: data.name || 'Customer',
            phone: cleanPhone,
            email: data.email.toLowerCase(),
            isNew: false
          };
        }
      }

      // 2) Fallback: check previous `orders` in case they booked before
      if (!existingUser) {
        const orderQuery = query(ordersCollection, where('phone', '==', cleanPhone));
        const orderSnap = await getDocs(orderQuery);
        if (!orderSnap.empty) {
          const pastOrder = orderSnap.docs[0].data();
          if (pastOrder.email) {
            existingUser = {
              name: pastOrder.name || 'Customer',
              phone: cleanPhone,
              email: pastOrder.email.toLowerCase(),
              isNew: true // save into `users` collection once verified
            };
          }
        }
      }

      if (existingUser) {
        await dispatchEmailOtp(existingUser);
        setPendingAuthUser(existingUser);
        setOtpInput('');
        setAuthStep('otp');
      } else {
        // Phone not found in DB -> ask for name & email to register
        setAuthPhone(cleanPhone);
        setAuthStep('register');
      }
    } catch (err) {
      console.error('Phone lookup / OTP send error:', err);
      alert('Could not send OTP right now. Please check your internet or EmailJS configuration.');
    } finally {
      setAuthLoading(false);
    }
  };

  // Step 2 (New Users Only): Collect Name + Email and send OTP
  const handleRegisterAndSendOtp = async e => {
    e.preventDefault();
    const cleanPhone = normalizePhone(authPhone);
    const cleanName = authName.trim();
    const cleanEmail = authEmail.trim().toLowerCase();

    if (!cleanName) {
      alert('Please enter your full name.');
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      alert('Please enter a valid email address.');
      return;
    }

    setAuthLoading(true);
    try {
      const newUser = {
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        isNew: true
      };
      await dispatchEmailOtp(newUser);
      setPendingAuthUser(newUser);
      setOtpInput('');
      setAuthStep('otp');
    } catch (err) {
      console.error('Register OTP send error:', err);
      alert('Unable to send OTP email. Please double-check your email address and try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  // Step 3: Verify 6-Digit Email OTP & Complete Login
  const handleVerifyOtp = async e => {
    e.preventDefault();
    const entered = otpInput.trim();
    if (!entered || !pendingAuthUser || !generatedOtp) return;

    if (Date.now() > generatedOtp.expiresAt) {
      alert('This OTP has expired. Please click "Resend OTP" to get a fresh code.');
      return;
    }

    if (entered !== generatedOtp.code) {
      alert('Incorrect OTP. Please check your email inbox (and Spam folder) and try again.');
      return;
    }

    setAuthLoading(true);
    try {
      // Save or update verified user record in Firestore `users` collection
      if (pendingAuthUser.isNew) {
        await setDoc(
          doc(db, 'users', pendingAuthUser.phone),
          {
            name: pendingAuthUser.name,
            phone: pendingAuthUser.phone,
            email: pendingAuthUser.email,
            createdAt: serverTimestamp()
          },
          { merge: true }
        );
      }

      const loggedUser = {
        name: pendingAuthUser.name,
        phone: pendingAuthUser.phone,
        email: pendingAuthUser.email,
        contact: pendingAuthUser.phone
      };

      localStorage.setItem('ld_user', JSON.stringify(loggedUser));
      setCurrentUser(loggedUser);
      resetAuthFlow();
      setAuthPhone('');
      setAuthModalOpen(false);
    } catch (err) {
      console.error('Failed to finalize login:', err);
      alert('Verified, but failed to save profile in database. Check your Firestore rules.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!pendingAuthUser) return;
    setAuthLoading(true);
    try {
      await dispatchEmailOtp(pendingAuthUser);
      alert(`A new 6-digit OTP has been sent to ${maskEmail(pendingAuthUser.email)}.`);
    } catch (err) {
      console.error('Resend OTP error:', err);
      alert('Failed to resend OTP. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('ld_user');
    setCurrentUser(null);
    setOrders([]);
    resetAuthFlow();
    setAuthPhone('');
    setAuthModalOpen(false);
  };

  // --------------------------------------------------------------------------
  // Fetch Logged-In User's Orders from Firebase Firestore
  // --------------------------------------------------------------------------
  const fetchUserOrders = async (userObj = currentUser) => {
    if (!userObj) {
      setOrders([]);
      return;
    }

    setLoadingOrders(true);
    const userPhone = normalizePhone(userObj.phone || userObj.contact);

    try {
      const q = query(ordersCollection, where('phone', '==', userPhone));
      const snapshot = await getDocs(q);
      const fetched = snapshot.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

      setOrders(fetched);
    } catch (err) {
      console.error('Failed to fetch orders from Firebase:', err);
      const cached = JSON.parse(localStorage.getItem('ld_orders') || '[]').filter(
        o => normalizePhone(o.phone) === userPhone
      );
      setOrders(cached);
    } finally {
      setLoadingOrders(false);
    }
  };

  const openOrdersModal = () => {
    setNavOpen(false);
    setOrdersModalOpen(true);
    fetchUserOrders();
  };

  // --------------------------------------------------------------------------
  // Booking Submit -> Open Payment Modal
  // --------------------------------------------------------------------------
  const handleBookingSubmit = e => {
    e.preventDefault();

    if (!currentUser) {
      alert('Please log in with your mobile number first to complete your booking.');
      setAuthModalOpen(true);
      return;
    }

    if (!isValidIndianMobile(clientPhone)) {
      alert('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    if (!isValidEmail(clientEmail)) {
      alert('Please enter a valid email address.');
      return;
    }

    const orderNumber = 'LD-' + Math.floor(100000 + Math.random() * 900000);
    const expectedDeliveryDate = getExpectedDeliveryDate(
      startDate,
      pricing.service.deliveryDays
    );

    const webDetails = showWeb ? `${websiteType} — ${websiteScope.trim()}` : null;

    const floorPlanDetails = showFloorPlan
      ? `${buildingType} (${pricing.area.toLocaleString('en-IN')} sq.ft) — ${floorPlanScope.trim()}`
      : null;

    const cleanPhone = normalizePhone(clientPhone);

    const bookingPayload = {
      orderNumber,
      name: clientName.trim(),
      phone: cleanPhone,
      email: clientEmail.trim().toLowerCase(),
      orderDate: new Date().toISOString().split('T')[0],
      expectedDeliveryDate,
      price: pricing.total,

      userKey: normalizePhone(currentUser.phone || currentUser.contact),
      startDate,
      category: pricing.category,
      serviceName: pricing.service.name,
      turnaround: pricing.service.turnaround,
      webDetails,
      floorPlanDetails,
      areaSqft: pricing.area,
      floorPlanCost: pricing.floorPlanCost,
      notes: projectNotes.trim(),
      createdAtMs: Date.now()
    };

    setPendingBookingData(bookingPayload);
    setUpiUtrInput('');
    setPayMethod('direct_upi');
    setPaymentModalOpen(true);
  };

  // --------------------------------------------------------------------------
  // Payment & Save Order to Firestore
  // --------------------------------------------------------------------------
  const finalizeBooking = async ({ paymentMethod, paymentRef, status }) => {
    if (!pendingBookingData) return;

    setSavingOrder(true);
    const completedOrder = {
      ...pendingBookingData,
      paymentMethod,
      paymentRef,
      status
    };

    try {
      await addDoc(ordersCollection, {
        ...completedOrder,
        createdAt: serverTimestamp()
      });
    } catch (err) {
      console.error('Firestore save failed:', err);
      alert('Order recorded locally, but could not save to Firebase. Check your Firestore rules and config.');
    } finally {
      setSavingOrder(false);
    }

    const existingOrders = JSON.parse(localStorage.getItem('ld_orders') || '[]');
    existingOrders.unshift(completedOrder);
    localStorage.setItem('ld_orders', JSON.stringify(existingOrders));

    setPaymentModalOpen(false);
    setWebsiteScope('');
    setFloorPlanScope('');
    setProjectNotes('');
    setStartDate(getTomorrowDate());

    setOrdersModalOpen(true);
    await fetchUserOrders();

    const waLines = [
      `Hello Let's Develop! New Paid Booking:`,
      `Order Number: ${completedOrder.orderNumber}`,
      `Service: ${completedOrder.serviceName}`,
      completedOrder.webDetails ? `Website: ${completedOrder.webDetails}` : null,
      completedOrder.floorPlanDetails ? `Floor Plan: ${completedOrder.floorPlanDetails}` : null,
      `Price: ${formatINR(completedOrder.price)}`,
      `Order Date: ${completedOrder.orderDate}`,
      `Expected Delivery: ${completedOrder.expectedDeliveryDate}`,
      `Payment Ref: ${completedOrder.paymentRef}`,
      `Client: ${completedOrder.name} | Phone: ${completedOrder.phone} | Email: ${completedOrder.email}`
    ].filter(Boolean);

    const waText = encodeURIComponent(waLines.join('\n'));
    if (
      window.confirm(
        `Booking Recorded! Order Number: ${completedOrder.orderNumber}.\nClick OK to send your payment receipt to Let's Develop on WhatsApp (+91 77658 95851).`
      )
    ) {
      window.open(`https://wa.me/${CONFIG.whatsappNumber}?text=${waText}`, '_blank');
    }
  };

  const launchRazorpayCheckout = () => {
    if (!CONFIG.razorpayKeyId) {
      alert('Razorpay Key ID is not configured yet. Please use "Direct UPI Transfer" or add your rzp_live_ key in App.jsx.');
      return;
    }
    if (!window.Razorpay) {
      alert('Razorpay SDK not loaded. Make sure checkout.js is added to index.html.');
      return;
    }

    const options = {
      key: CONFIG.razorpayKeyId,
      amount: pendingBookingData.price * 100,
      currency: 'INR',
      name: CONFIG.businessName,
      description: `${pendingBookingData.serviceName} (${pendingBookingData.orderNumber})`,
      prefill: {
        name: pendingBookingData.name,
        contact: pendingBookingData.phone,
        email: pendingBookingData.email
      },
      notes: {
        order_number: pendingBookingData.orderNumber
      },
      theme: { color: '#1d63ed' },
      handler: response => {
        finalizeBooking({
          paymentMethod: `Razorpay (${response.razorpay_payment_id})`,
          paymentRef: response.razorpay_payment_id,
          status: 'Paid & Confirmed'
        });
      }
    };

    const rzp = new window.Razorpay(options);
    rzp.on('payment.failed', response => {
      alert(`Payment failed: ${response.error.description}`);
    });
    rzp.open();
  };

  const handleConfirmPayment = () => {
    if (!pendingBookingData) return;

    if (payMethod === 'razorpay') {
      launchRazorpayCheckout();
    } else {
      const utr = upiUtrInput.trim();
      if (!/^[a-zA-Z0-9]{10,20}$/.test(utr)) {
        alert('Please enter a valid 12-digit UPI Transaction / UTR Reference Number after completing payment.');
        return;
      }
      finalizeBooking({
        paymentMethod: `Direct UPI (UTR: ${utr})`,
        paymentRef: utr,
        status: 'Payment Submitted (UTR Verification)'
      });
    }
  };

  const upiUri = pendingBookingData
    ? `upi://pay?pa=${encodeURIComponent(CONFIG.merchantUpiId)}&pn=${encodeURIComponent(CONFIG.merchantPayeeName)}&am=${pendingBookingData.price}&cu=INR&tn=${encodeURIComponent(pendingBookingData.orderNumber)}`
    : '#';

  // ============================================================================
  // RENDER
  // ============================================================================
  return (
    <>
      {/* Navigation */}
      <header id="top" className="navbar">
        <div className="container nav-container">
          <a href="#top" className="brand">
            <span className="brand-icon">&lt;/&gt;</span>
            <span className="brand-text">
              Let’s <span>Develop</span>
            </span>
          </a>

          <nav className={`nav-links ${navOpen ? 'open' : ''}`} id="navLinks">
            <a href="#services" onClick={() => setNavOpen(false)}>Services</a>
            <a href="#exclusions" onClick={() => setNavOpen(false)}>What We Don&apos;t Do</a>
            <a href="#booking" onClick={() => setNavOpen(false)}>Book Order</a>
            <a href="#team" onClick={() => setNavOpen(false)}>Our Team</a>
            <a href="#contact" onClick={() => setNavOpen(false)}>Contact</a>
            <button type="button" className="nav-link-btn" onClick={openOrdersModal}>
              My Bookings
            </button>
          </nav>

          <div className="nav-actions">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setAuthModalOpen(true)}
            >
              {currentUser ? `Hi, ${currentUser.name.split(' ')[0]}` : 'Login / Sign Up'}
            </button>
            <button
              type="button"
              className="menu-toggle"
              aria-label="Toggle Menu"
              onClick={() => setNavOpen(prev => !prev)}
            >
              &#9776;
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section
        className="hero"
        style={{
          backgroundImage: `url(${heroWallpaper})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat'
        }}
      >
        <div className="hero-overlay" />
        <div className="container hero-grid">
          <div className="hero-content">
            <div className="badge">
              Let’s Develop &mdash; Technology &amp; Architectural Design Solutions
            </div>
            <h1>We Build Your Digital &amp; Architectural Design Ideas.</h1>
            <p>
              Professional business websites, custom web applications, and precision residential
              &amp; commercial building floor plans—engineered with transparent pricing and fast
              turnaround.
            </p>
            <div className="hero-cta">
              <a href="#booking" className="btn btn-primary">Book Your Order</a>
              <a
                href="https://wa.me/917765895851?text=Hello%20Let's%20Develop,%20I%20would%20like%20to%20book%20a%20service."
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-whatsapp"
              >
                WhatsApp: 77658 95851
              </a>
              <a href="tel:+919399375483" className="btn btn-secondary">
                Call: 93993 75483
              </a>
            </div>
            <div className="hero-stats">
              <div>
                <strong>₹9,999 Website</strong>
                <span>3 Days + 2 Updates/Wk (1 Yr)</span>
              </div>
              <div>
                <strong>₹10 / Sq.Ft</strong>
                <span>Floor Plans in 3 Days</span>
              </div>
              <div>
                <strong>Mobile Apps</strong>
                <span>Coming Soon</span>
              </div>
            </div>
          </div>

          <div className="hero-visual">
            <div className="glass-panel">
              <div className="panel-header">
                <span className="dot red" />
                <span className="dot yellow" />
                <span className="dot green" />
                <span className="panel-title">lets-develop // solutions-hub</span>
              </div>
              <div className="panel-body">
                <div className="preview-box web-box">
                  <span className="tag">Active &bull; 3 Days Delivery</span>
                  <h4>Website Development &mdash; ₹9,999</h4>
                  <p>
                    Professional business &amp; custom websites, web apps, plus 2 updates per week
                    for 1 full year.
                  </p>
                </div>
                <div className="preview-box civil-box">
                  <span className="tag civil">Active &bull; 3 Days Delivery</span>
                  <h4>Architectural Floor Plan Design &mdash; ₹10/sq.ft</h4>
                  <p>
                    Residential and commercial building plans priced cleanly at ₹10 per sq.ft.
                  </p>
                </div>
                <div className="coming-soon-strip">
                  <span className="soon-pill">Coming Soon</span>
                  <span>Mobile App Development (Android &amp; iOS)</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section id="services" className="section">
        <div className="container">
          <div className="section-header">
            <span className="section-tag">Core Services</span>
            <h2>Technology &amp; Architectural Design Solutions</h2>
            <p>
              Focused engineering and architectural design with transparent pricing and fast
              turnaround times.
            </p>
          </div>

          <div className="services-grid-2">
            <article className="service-card featured">
              <div className="card-badge">3 Days Delivery</div>
              <div className="service-icon web-icon">&lt;/&gt;</div>
              <h3>1. Website Development</h3>
              <div className="price-tag">
                ₹9,999 <span>/ complete website</span>
              </div>
              <p className="service-desc">
                Professional business websites, custom websites, responsive designs, and web
                applications built for reliability and performance.
              </p>
              <ul className="feature-list">
                <li><strong>Delivery Time:</strong> 3 Days</li>
                <li><strong>Included Support:</strong> 2 updates in website per week for 1 year</li>
                <li>
                  <strong>Includes:</strong> Custom responsive layout, domain setup support, and
                  secure booking integration
                </li>
              </ul>
              <button
                type="button"
                className="btn btn-primary btn-full select-plan-btn"
                onClick={() => handleSelectPlan('web')}
              >
                Book Website Development (₹9,999)
              </button>
            </article>

            <article className="service-card featured civil-border">
              <div className="card-badge civil-badge">3 Days Delivery</div>
              <div className="service-icon civil-icon">&#9635;</div>
              <h3>2. Architectural Floor Plan Design</h3>
              <div className="price-tag civil-price">
                ₹10 <span>/ sq.ft</span>
              </div>
              <p className="service-desc">
                Residential and commercial building floor plans crafted with civil engineering
                precision, space optimization, and structural clarity.
              </p>
              <ul className="feature-list">
                <li><strong>Delivery Time:</strong> 3 Days</li>
                <li><strong>Pricing Model:</strong> Flat ₹10 per sq.ft based on building area</li>
                <li>
                  <strong>Includes:</strong> Residential &amp; commercial floor layouts with
                  accurate dimensions
                </li>
              </ul>
              <button
                type="button"
                className="btn btn-civil btn-full select-plan-btn"
                onClick={() => handleSelectPlan('floorplan')}
              >
                Calculate Sq.Ft &amp; Book Floor Plan
              </button>
            </article>
          </div>

          <div className="coming-soon-banner">
            <span className="soon-badge">Coming Soon</span>
            <p>
              <strong>Mobile App Development:</strong> Android and iOS applications, including
              publishing support for Google Play and Apple App Store, are currently under
              development and will be launching soon.
            </p>
          </div>
        </div>
      </section>

      {/* Excluded Services Policy */}
      <section id="exclusions" className="section bg-light">
        <div className="container">
          <div className="scope-box">
            <div className="scope-info">
              <span className="section-tag">Service Boundaries</span>
              <h3>What We Will NOT Provide</h3>
              <p>
                To maintain strict engineering quality and fast 3-day delivery,{' '}
                <strong>Let’s Develop</strong> focuses exclusively on software/web development and
                architectural floor plans.
              </p>
            </div>
            <div className="not-provided-card">
              <h4>Excluded Services (Not Provided):</h4>
              <ul className="excluded-grid">
                <li><span>&times;</span> Digital marketing</li>
                <li><span>&times;</span> Social media management</li>
                <li><span>&times;</span> Paid advertising</li>
                <li><span>&times;</span> SEO campaigns</li>
                <li><span>&times;</span> Lead generation</li>
                <li><span>&times;</span> Business promotion</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Booking System Section */}
      <section id="booking" className="section">
        <div className="container">
          <div className="section-header">
            <span className="section-tag">Customer Booking Portal</span>
            <h2>Book Your Website or Architectural Floor Plan</h2>
            <p>
              Select Website, Floor Plan, or Both—the form options and total price update
              automatically.
            </p>
          </div>

          <div className="booking-layout">
            <form className="booking-form-card" onSubmit={handleBookingSubmit}>
              {!currentUser && (
                <div className="login-banner">
                  <span>
                    You are browsing as a guest. Please log in with your mobile number to place
                    &amp; track your order.
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => setAuthModalOpen(true)}
                  >
                    Login Now
                  </button>
                </div>
              )}

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="serviceCategory">Select Service *</label>
                  <select
                    id="serviceCategory"
                    value={serviceCategory}
                    onChange={e => setServiceCategory(e.target.value)}
                    required
                  >
                    <option value="web">Website Development — ₹9,999 (3 Days)</option>
                    <option value="floorplan">
                      Architectural Floor Plan Design — ₹10 / sq.ft (3 Days)
                    </option>
                    <option value="both">Both (Website Development + Floor Plan Design)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="turnaroundDisplay">Delivery &amp; Included Support</label>
                  <input
                    type="text"
                    id="turnaroundDisplay"
                    readOnly
                    value={activeService.turnaround}
                  />
                </div>
              </div>

              {/* Dynamic Website Options */}
              {showWeb && (
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="websiteType">Website Category *</label>
                    <select
                      id="websiteType"
                      value={websiteType}
                      onChange={e => setWebsiteType(e.target.value)}
                    >
                      <option value="Business / Corporate Website">
                        Business / Corporate Website
                      </option>
                      <option value="E-Commerce / Product Store">E-Commerce / Product Store</option>
                      <option value="Custom Web Application">Custom Web Application</option>
                      <option value="Portfolio / Service Booking Site">
                        Portfolio / Service Booking Site
                      </option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label htmlFor="websiteScope">Desired Domain / Business Name *</label>
                    <input
                      type="text"
                      id="websiteScope"
                      placeholder="e.g., mybusiness.in - Construction Firm"
                      value={websiteScope}
                      onChange={e => setWebsiteScope(e.target.value)}
                      required
                    />
                  </div>
                </div>
              )}

              {/* Dynamic Floor Plan Options */}
              {showFloorPlan && (
                <>
                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="buildingType">Building Type *</label>
                      <select
                        id="buildingType"
                        value={buildingType}
                        onChange={e => setBuildingType(e.target.value)}
                      >
                        <option value="Residential Building">Residential Building</option>
                        <option value="Commercial Building">Commercial Building</option>
                        <option value="Mixed-Use (Residential + Commercial)">
                          Mixed-Use (Residential + Commercial)
                        </option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label htmlFor="plotAreaSqft">
                        Total Building Area (in Sq.Ft @ ₹10/sq.ft) *
                      </label>
                      <input
                        type="number"
                        id="plotAreaSqft"
                        min="100"
                        step="10"
                        placeholder="e.g., 1200"
                        value={plotAreaSqft}
                        onChange={e => setPlotAreaSqft(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="floorPlanScope">
                        Plot Dimensions, Facing &amp; Number of Floors *
                      </label>
                      <input
                        type="text"
                        id="floorPlanScope"
                        placeholder="e.g., 30x40 ft East-Facing, G+1 Floors, Patna"
                        value={floorPlanScope}
                        onChange={e => setFloorPlanScope(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="rateDisplay">Floor Plan Rate &amp; Delivery</label>
                      <input
                        type="text"
                        id="rateDisplay"
                        readOnly
                        value="₹10 / sq.ft (3 Days Delivery)"
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Client Details */}
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="clientName">Your Full Name *</label>
                  <input
                    type="text"
                    id="clientName"
                    placeholder="e.g., Rajesh Kumar"
                    value={clientName}
                    onChange={e => setClientName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="clientPhone">Mobile Number *</label>
                  <input
                    type="tel"
                    id="clientPhone"
                    placeholder="e.g., 9876543210"
                    value={clientPhone}
                    onChange={e => setClientPhone(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="clientEmail">Email Address *</label>
                  <input
                    type="email"
                    id="clientEmail"
                    placeholder="e.g., name@business.com"
                    value={clientEmail}
                    onChange={e => setClientEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="deliveryDate">Preferred Start Date *</label>
                  <input
                    type="date"
                    id="deliveryDate"
                    value={startDate}
                    onChange={e => setStartDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="projectNotes">Additional Requirements &amp; Specifications</label>
                <input
                  type="text"
                  id="projectNotes"
                  placeholder={activeService.notesPlaceholder}
                  value={projectNotes}
                  onChange={e => setProjectNotes(e.target.value)}
                />
              </div>

              <div className="checkout-bar">
                <div className="total-box">
                  <span>{pricing.formulaLabel}</span>
                  <strong>{formatINR(pricing.total)}</strong>
                </div>
                <button type="submit" className="btn btn-primary btn-lg">
                  Proceed to Payment &rarr;
                </button>
              </div>
            </form>

            <aside className="booking-sidebar">
              <div className="info-card">
                <h4>Direct Contact</h4>
                <p>Call or message us directly on WhatsApp to discuss your project.</p>
                <div className="contact-pills">
                  <a href="tel:+919399375483" className="pill-link">
                    <strong>Calling Number:</strong> +91 93993 75483
                  </a>
                  <a
                    href="https://wa.me/917765895851"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pill-link whatsapp"
                  >
                    <strong>WhatsApp Number:</strong> +91 77658 95851
                  </a>
                </div>
              </div>

              <div className="info-card">
                <h4>Order Process</h4>
                <ol className="steps-list">
                  <li><strong>Login:</strong> Enter your phone number &amp; verify via Email OTP.</li>
                  <li><strong>Select Option:</strong> Choose Website, Floor Plan, or Both.</li>
                  <li><strong>Pay Online:</strong> Complete payment via Direct UPI or Razorpay.</li>
                  <li><strong>Fast Delivery:</strong> Website in 3 days; Floor Plan in 3 days.</li>
                </ol>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* Team Section */}
      <section id="team" className="section bg-light">
        <div className="container">
          <div className="section-header">
            <span className="section-tag">Engineering Leadership</span>
            <h2>Meet the Specialists Behind Let’s Develop</h2>
            <p>
              Qualified engineering expertise across custom web applications and architectural
              building floor plans.
            </p>
          </div>

          <div className="team-grid">
            <article className="profile-card">
              <div className="profile-top">
                <div className="avatar">SS</div>
                <div>
                  <h3>Shantanu Singh</h3>
                  <p className="role">Website &amp; Software Development Lead</p>
                  <p className="location">Punpun, Patna - 804453</p>
                </div>
              </div>
              <div className="profile-body">
                <p className="profile-summary">
                  B.Tech in Electronics &amp; Communication (IIIT Naya Raipur) and Full-Stack Web
                  Developer specializing in custom business websites, responsive front-end
                  interfaces, and Java / Spring Boot / SQL web applications.
                </p>
                <div className="tags-cloud">
                  <span>HTML5 / CSS3 / JS</span>
                  <span>Java &amp; Spring Boot</span>
                  <span>SQL Databases</span>
                  <span>Custom Web Apps</span>
                </div>
                <div className="profile-footer">
                  <a href="mailto:shantanu001111@gmail.com">shantanu001111@gmail.com</a>
                  <a href="tel:+919399375483">+91 93993 75483</a>
                </div>
              </div>
            </article>

            <article className="profile-card">
              <div className="profile-top">
                <div className="avatar civil-avatar">SH</div>
                <div>
                  <h3>Shubham</h3>
                  <p className="role">Architectural Floor Plan &amp; Civil Design Lead</p>
                  <p className="location">Patna, Bihar</p>
                </div>
              </div>
              <div className="profile-body">
                <p className="profile-summary">
                  B.Tech in Civil Engineering (RTU, Kota) with site inspection experience at Magadha
                  Developers—specializing in residential and commercial building floor plans,
                  structural feasibility, and building code compliance.
                </p>
                <div className="tags-cloud">
                  <span>Residential Floor Plans</span>
                  <span>Commercial Layouts</span>
                  <span>Structural Feasibility</span>
                  <span>Building Code Compliance</span>
                </div>
                <div className="profile-footer">
                  <a href="mailto:shubhamsingh999101@gmail.com">shubhamsingh999101@gmail.com</a>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="contact" className="footer">
        <div className="container footer-grid">
          <div>
            <a href="#top" className="brand footer-brand">
              <span className="brand-icon">&lt;/&gt;</span>
              <span className="brand-text">
                Let’s <span>Develop</span>
              </span>
            </a>
            <p className="footer-desc">
              Let’s Develop &mdash; Technology &amp; Architectural Design Solutions. Professional
              business websites, web applications, and residential/commercial floor plans.
            </p>
          </div>

          <div>
            <h4>Direct Contact</h4>
            <ul className="footer-links">
              <li>
                <strong>Calling:</strong> <a href="tel:+919399375483">+91 93993 75483</a>
              </li>
              <li>
                <strong>WhatsApp:</strong>{' '}
                <a
                  href="https://wa.me/917765895851"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  +91 77658 95851
                </a>
              </li>
              <li>
                <strong>Email:</strong>{' '}
                <a href="mailto:shantanu001111@gmail.com">shantanu001111@gmail.com</a>
              </li>
              <li><strong>Location:</strong> Punpun, Patna - 804453</li>
            </ul>
          </div>

          <div>
            <h4>Quick Links</h4>
            <ul className="footer-links">
              <li><a href="#services">Website Development (₹9,999)</a></li>
              <li><a href="#services">Floor Plan Design (₹10/sq.ft)</a></li>
              <li><a href="#exclusions">Excluded Services Policy</a></li>
              <li><a href="#booking">Book an Order</a></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <p>&copy; 2026 Let’s Develop. All rights reserved.</p>
        </div>
      </footer>

      {/* Floating WhatsApp Button */}
      <a
        href="https://wa.me/917765895851?text=Hi%20Let's%20Develop,%20I%20want%20to%20discuss%20a%20project."
        className="floating-wa"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp"
      >
        WhatsApp
      </a>

      {/* Customer Login / Email OTP Modal */}
      {authModalOpen && (
        <div
          className="modal-backdrop"
          onClick={e => {
            if (e.target === e.currentTarget) setAuthModalOpen(false);
          }}
        >
          <div className="modal-card">
            <button
              type="button"
              className="modal-close"
              onClick={() => setAuthModalOpen(false)}
            >
              &times;
            </button>
            <h3>Customer Login</h3>
            <p className="modal-sub">
              Enter your 10-digit mobile number to receive a 6-digit OTP on your registered email.
            </p>

            {currentUser ? (
              <div>
                <p className="logged-in-msg">
                  Signed in as <strong>{currentUser.name}</strong>
                  <br />
                  <small>
                    {currentUser.phone} &bull; {currentUser.email}
                  </small>
                </p>
                <button type="button" className="btn btn-outline btn-full" onClick={handleLogout}>
                  Logout
                </button>
              </div>
            ) : authStep === 'phone' ? (
              <form onSubmit={handlePhoneLookup}>
                <div className="form-group">
                  <label htmlFor="authPhone">10-Digit Mobile Number *</label>
                  <input
                    type="tel"
                    id="authPhone"
                    maxLength={13}
                    placeholder="e.g., 9876543210"
                    value={authPhone}
                    onChange={e => setAuthPhone(e.target.value)}
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="btn btn-primary btn-full"
                  disabled={authLoading}
                >
                  {authLoading ? 'Checking & Sending OTP...' : 'Continue'}
                </button>
              </form>
            ) : authStep === 'register' ? (
              <form onSubmit={handleRegisterAndSendOtp}>
                <div className="otp-notice">
                  Mobile number <strong>+91 {authPhone}</strong> is not registered yet. Enter your
                  name and email to receive your login OTP.
                </div>
                <div className="form-group">
                  <label htmlFor="authName">Full Name *</label>
                  <input
                    type="text"
                    id="authName"
                    placeholder="Enter your full name"
                    value={authName}
                    onChange={e => setAuthName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="authEmail">Email Address (for OTP) *</label>
                  <input
                    type="email"
                    id="authEmail"
                    placeholder="e.g., name@gmail.com"
                    value={authEmail}
                    onChange={e => setAuthEmail(e.target.value)}
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="btn btn-primary btn-full"
                  disabled={authLoading}
                >
                  {authLoading ? 'Sending OTP...' : 'Send 6-Digit OTP to Email'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-full"
                  style={{ marginTop: 8 }}
                  onClick={resetAuthFlow}
                >
                  Change Mobile Number
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp}>
                <div className="otp-notice">
                  A 6-digit OTP has been sent to your registered email:{' '}
                  <strong>{maskEmail(pendingAuthUser?.email)}</strong>
                  {otpMode === 'preview' && (
                    <>
                      <br />
                      <small>
                        (EmailJS keys not added yet — Preview OTP: <strong>123456</strong>)
                      </small>
                    </>
                  )}
                </div>
                <div className="form-group">
                  <label htmlFor="otpInput">Enter 6-Digit Email OTP *</label>
                  <input
                    type="text"
                    id="otpInput"
                    maxLength={6}
                    placeholder="Enter 6-digit OTP"
                    value={otpInput}
                    onChange={e => setOtpInput(e.target.value.replace(/\D/g, ''))}
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="btn btn-primary btn-full"
                  disabled={authLoading}
                >
                  {authLoading ? 'Verifying...' : 'Verify & Login'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-full"
                  style={{ marginTop: 8 }}
                  disabled={authLoading}
                  onClick={handleResendOtp}
                >
                  Resend OTP
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-full"
                  style={{ marginTop: 8 }}
                  onClick={resetAuthFlow}
                >
                  Use Different Mobile Number
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {paymentModalOpen && pendingBookingData && (
        <div
          className="modal-backdrop"
          onClick={e => {
            if (e.target === e.currentTarget) setPaymentModalOpen(false);
          }}
        >
          <div className="modal-card">
            <button
              type="button"
              className="modal-close"
              onClick={() => setPaymentModalOpen(false)}
            >
              &times;
            </button>
            <h3>Complete Your Payment</h3>

            <div className="order-summary-box">
              <p><strong>Order Number:</strong> {pendingBookingData.orderNumber}</p>
              <p><strong>Service:</strong> {pendingBookingData.serviceName}</p>
              {pendingBookingData.webDetails && (
                <p><strong>Website:</strong> {pendingBookingData.webDetails}</p>
              )}
              {pendingBookingData.floorPlanDetails && (
                <p><strong>Floor Plan:</strong> {pendingBookingData.floorPlanDetails}</p>
              )}
              <p><strong>Expected Delivery:</strong> {pendingBookingData.expectedDeliveryDate}</p>
              <p style={{ marginTop: 8, fontSize: '1.05rem' }}>
                <strong>Total Payable:</strong> {formatINR(pendingBookingData.price)}
              </p>
            </div>

            <div className="payment-methods">
              <label className="pay-option">
                <input
                  type="radio"
                  name="payMethod"
                  value="direct_upi"
                  checked={payMethod === 'direct_upi'}
                  onChange={() => setPayMethod('direct_upi')}
                />
                <span>Direct UPI Transfer (GPay / PhonePe / Paytm &mdash; 0% Fee)</span>
              </label>
              <label className="pay-option">
                <input
                  type="radio"
                  name="payMethod"
                  value="razorpay"
                  checked={payMethod === 'razorpay'}
                  onChange={() => setPayMethod('razorpay')}
                />
                <span>Razorpay Online Checkout (UPI / Cards / NetBanking)</span>
              </label>
            </div>

            {payMethod === 'direct_upi' ? (
              <div className="upi-box">
                <p>
                  Pay to UPI ID: <strong>{CONFIG.merchantUpiId}</strong>
                </p>
                <div style={{ margin: '10px 0', textAlign: 'center' }}>
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(upiUri)}`}
                    alt="Scan UPI QR to Pay"
                    style={{
                      width: 160,
                      height: 160,
                      borderRadius: 8,
                      border: '1px solid #cbd5e1'
                    }}
                  />
                </div>
                <a
                  href={upiUri}
                  className="btn btn-outline btn-full"
                  style={{ marginBottom: 10 }}
                >
                  Open UPI App on Mobile
                </a>
                <div className="form-group" style={{ marginBottom: 4 }}>
                  <label htmlFor="upiUtrInput">Enter 12-Digit UPI Transaction / UTR ID *</label>
                  <input
                    type="text"
                    id="upiUtrInput"
                    maxLength={20}
                    placeholder="e.g., 432891045612"
                    value={upiUtrInput}
                    onChange={e => setUpiUtrInput(e.target.value)}
                  />
                </div>
                <small>
                  After paying via any UPI app, paste the 12-digit UTR/Ref number above to confirm.
                </small>
              </div>
            ) : (
              <div className="upi-box">
                <p><strong>Instant Automated Payment</strong></p>
                <small>
                  Click below to open the secure Razorpay window and pay via UPI, Credit/Debit Card,
                  or NetBanking.
                </small>
              </div>
            )}

            <button
              type="button"
              className="btn btn-primary btn-full"
              style={{ marginTop: 12 }}
              disabled={savingOrder}
              onClick={handleConfirmPayment}
            >
              {savingOrder
                ? 'Saving Order...'
                : payMethod === 'razorpay'
                  ? `Pay ${formatINR(pendingBookingData.price)} via Razorpay`
                  : 'Submit UTR & Confirm Booking'}
            </button>
          </div>
        </div>
      )}

      {/* My Bookings Modal */}
      {ordersModalOpen && (
        <div
          className="modal-backdrop"
          onClick={e => {
            if (e.target === e.currentTarget) setOrdersModalOpen(false);
          }}
        >
          <div className="modal-card modal-wide">
            <button
              type="button"
              className="modal-close"
              onClick={() => setOrdersModalOpen(false)}
            >
              &times;
            </button>
            <h3>My Bookings &amp; Invoices</h3>

            <div className="orders-list">
              {!currentUser ? (
                <p style={{ color: '#475569' }}>
                  Please log in with your mobile number to view your orders.
                </p>
              ) : loadingOrders ? (
                <p style={{ color: '#475569' }}>Loading your orders...</p>
              ) : orders.length === 0 ? (
                <p style={{ color: '#475569' }}>
                  No bookings found for your account yet. Select Website Development, Architectural
                  Floor Plan Design, or Both to create your first order.
                </p>
              ) : (
                orders.map(order => (
                  <div className="order-item" key={order.id || order.orderNumber}>
                    <div className="order-item-head">
                      <strong>
                        {order.orderNumber} &bull; {order.serviceName}
                      </strong>
                      <span className="status-pill">{order.status}</span>
                    </div>
                    <p style={{ fontSize: '0.88rem', color: '#475569' }}>
                      <strong>Client:</strong> {order.name} ({order.phone} | {order.email})
                    </p>
                    <p style={{ fontSize: '0.88rem', color: '#475569' }}>
                      <strong>Order Date:</strong> {order.orderDate} |{' '}
                      <strong>Expected Delivery:</strong> {order.expectedDeliveryDate}
                    </p>
                    {order.webDetails && (
                      <p style={{ fontSize: '0.88rem', color: '#1d63ed' }}>
                        <strong>Website:</strong> {order.webDetails} (3 Days + 2 Updates/Wk for 1 Yr)
                      </p>
                    )}
                    {order.floorPlanDetails && (
                      <p style={{ fontSize: '0.88rem', color: '#0d9488' }}>
                        <strong>Floor Plan:</strong> {order.floorPlanDetails} @ ₹10/sq.ft (3 Days)
                      </p>
                    )}
                    <p style={{ fontSize: '0.95rem', marginTop: 6 }}>
                      <strong>Price:</strong> {formatINR(order.price)} via {order.paymentMethod}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}