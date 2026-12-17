import React, { useState, useEffect, useMemo } from 'react';
import { db } from './firebaseconfig.js';
import {
  collection,
  addDoc,
  doc,
  getDoc,
  setDoc,
  updateDoc,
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

const FLOORPLAN_RATE_PER_SQFT = 10;
const FLOORPLAN_DELIVERY_DAYS = 7;

const VASTU_OPTIONS = [
  '100% Vastu-Compliant Floor Map (Included)',
  'Flexible Vastu + Modern Space Optimization',
  'Modern Layout Only (No Vastu Restriction)'
];

const WEB_TIERS = {
  basic: {
    id: 'basic',
    name: 'Basic Presence',
    shortLabel: '1. Basic Presence — ₹10,000 (3 Days)',
    price: 10000,
    deliveryDays: 3,
    festivalUpdates: 0,
    badge: 'Starter • 3 Days',
    popular: false,
    pages: '1–3 Pages (Responsive)',
    catalogue: 'Basic photo strip (up to 6 photos)',
    formsPayments: 'Call, WhatsApp & Google Maps buttons',
    adminPortal: 'None',
    summary:
      'Clean digital presence for local shops, clinics, and freelancers who want customers to find and contact them fast.',
    features: [
      '1–3 mobile-responsive static pages',
      'Direct Call, WhatsApp & Google Map location buttons',
      'Domain connection & basic setup assistance',
      '0 free festival updates (available as paid add-on)'
    ]
  },
  standard: {
    id: 'standard',
    name: 'Business Standard',
    shortLabel: '2. Business Standard — ₹18,000 (5 Days)',
    price: 18000,
    deliveryDays: 5,
    festivalUpdates: 4,
    badge: 'Most Popular • 5 Days',
    popular: true,
    pages: '5–6 Pages',
    catalogue: 'Categorised gallery / menu / catalogue',
    formsPayments: 'Enquiry form connected to WhatsApp / Email',
    adminPortal: 'None',
    summary:
      'Ideal for showrooms, restaurants, marriage halls, and local businesses showcasing products or services with lead capture.',
    features: [
      '5–6 responsive pages with categorised product/service gallery',
      'Customer enquiry form routed to WhatsApp & Email',
      '4 complimentary festival theme/visual updates (1 Year)',
      'Domain setup & clean business presentation'
    ]
  },
  growth: {
    id: 'growth',
    name: 'Growth & Booking',
    shortLabel: '3. Growth & Booking — ₹28,000 (6 Days)',
    price: 28000,
    deliveryDays: 6,
    festivalUpdates: 8,
    badge: 'Booking Desk • 6 Days',
    popular: false,
    pages: '7–10 Pages',
    catalogue: 'Interactive catalogue or live price estimator',
    formsPayments: 'Booking form + 1-click PDF quote + UPI/Razorpay',
    adminPortal: 'None',
    summary:
      'Built for service providers, halls, and showrooms that want instant price estimates, PDF quotations, and online advance payments.',
    features: [
      '7–10 responsive pages with interactive catalogue or price calculator',
      'Online booking form with printable PDF quotation',
      'UPI & Razorpay online payment integration',
      '8 complimentary festival theme/visual updates (1 Year)'
    ]
  },
  pro: {
    id: 'pro',
    name: 'Complete Pro',
    shortLabel: '4. Complete Pro — ₹40,000 (7 Days)',
    price: 40000,
    deliveryDays: 7,
    festivalUpdates: 12,
    badge: 'Full Web App • 7 Days',
    popular: false,
    pages: 'Unlimited / Full Web App',
    catalogue: 'Full searchable catalogue / e-commerce store',
    formsPayments: 'Customer Login/OTP + Payments + Order Tracking & Edit',
    adminPortal: 'Staff / Owner Admin Dashboard + PDF Invoices',
    summary:
      'Complete custom web application with database, customer login/OTP, live order tracking & editing, staff admin panel, and all 12 festival updates.',
    features: [
      'Unlimited pages / full custom web application with database',
      'Customer OTP login, order tracking & self-service order editing',
      'Staff/Owner admin dashboard & automated PDF invoices',
      '12 complimentary festival theme/visual updates (1 Year)'
    ]
  }
};

const WEB_TIER_LIST = [
  WEB_TIERS.basic,
  WEB_TIERS.standard,
  WEB_TIERS.growth,
  WEB_TIERS.pro
];

const FESTIVAL_UPDATES_POLICY =
  'Complimentary festival-based theme/visual updates (e.g., Diwali, Holi, Dussehra, Independence Day, Republic Day, Eid, Christmas, New Year) are valid within 1 year from delivery based on your selected tier (0 in Basic, 4 in Standard, 8 in Growth, 12 in Complete Pro). Visual/theme adjustments only; new features or structural changes are billed separately.';

const ordersCollection = collection(db, 'orders');

// ============================================================================
// HELPERS
// ============================================================================
function getTomorrowDate() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}

function getExpectedDeliveryDate(startDateStr, daysToAdd = 7) {
  const base = startDateStr ? new Date(`${startDateStr}T00:00:00`) : new Date();
  base.setDate(base.getDate() + daysToAdd);
  const year = base.getFullYear();
  const month = String(base.getMonth() + 1).padStart(2, '0');
  const day = String(base.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatINR(amount) {
  return '₹' + Number(amount || 0).toLocaleString('en-IN');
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

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getNotesPlaceholder(category) {
  if (category === 'floorplan') {
    return 'Vastu room placements (pooja room, kitchen, master bedroom), 3BHK/4BHK, parking, setbacks, etc.';
  }
  if (category === 'both') {
    return 'Website pages/features AND Vastu floor map room count, parking, setbacks, etc.';
  }
  return 'Pages/features needed, reference websites, color preferences, etc.';
}

function calculateServicePricing(category, webTierKey, areaSqftInput) {
  const tier = WEB_TIERS[webTierKey] || WEB_TIERS.standard;

  if (category === 'web') {
    const festivalNote =
      tier.festivalUpdates > 0
        ? `${tier.festivalUpdates} Festival Theme Updates (1 Yr)`
        : 'No Free Festival Updates';
    const turnaround = `${tier.deliveryDays} Days Delivery + ${festivalNote}`;

    return {
      category: 'web',
      tier,
      serviceName: `Website Development — ${tier.name}`,
      deliveryDays: tier.deliveryDays,
      turnaround,
      notesPlaceholder: getNotesPlaceholder('web'),
      area: null,
      webCost: tier.price,
      floorPlanCost: 0,
      total: tier.price,
      formulaLabel: `${tier.name} (${formatINR(tier.price)} • ${turnaround})`
    };
  }

  const area = Math.max(100, Number(areaSqftInput) || 1000);
  const floorPlanCost = area * FLOORPLAN_RATE_PER_SQFT;

  if (category === 'floorplan') {
    const turnaround = `${FLOORPLAN_DELIVERY_DAYS} Days Delivery (Vastu-Compliant Floor Map)`;
    return {
      category: 'floorplan',
      tier: null,
      serviceName: 'Vastu-Compliant Architectural Floor Plan Design',
      deliveryDays: FLOORPLAN_DELIVERY_DAYS,
      turnaround,
      notesPlaceholder: getNotesPlaceholder('floorplan'),
      area,
      webCost: 0,
      floorPlanCost,
      total: floorPlanCost,
      formulaLabel: `${area.toLocaleString('en-IN')} sq.ft × ₹${FLOORPLAN_RATE_PER_SQFT}/sq.ft (${turnaround})`
    };
  }

  const deliveryDays = Math.max(tier.deliveryDays, FLOORPLAN_DELIVERY_DAYS);
  const festivalNote =
    tier.festivalUpdates > 0
      ? ` + ${tier.festivalUpdates} Festival Updates (1 Yr)`
      : '';
  const turnaround = `${deliveryDays} Days Delivery (Website + Vastu Floor Map)${festivalNote}`;
  const total = tier.price + floorPlanCost;

  return {
    category: 'both',
    tier,
    serviceName: `Website (${tier.name}) + Vastu Floor Plan`,
    deliveryDays,
    turnaround,
    notesPlaceholder: getNotesPlaceholder('both'),
    area,
    webCost: tier.price,
    floorPlanCost,
    total,
    formulaLabel: `${tier.name} (${formatINR(tier.price)}) + Vastu Floor Map (${area.toLocaleString('en-IN')} sq.ft × ₹${FLOORPLAN_RATE_PER_SQFT} = ${formatINR(floorPlanCost)})`
  };
}

// Parse legacy or current order objects when opening the Edit Order modal
function extractOrderEditDefaults(order) {
  let websiteTier = order.websiteTier || '';
  if (!websiteTier || !WEB_TIERS[websiteTier]) {
    const legacyWebPrice = Number(order.webCost ?? order.price ?? 0);
    if (legacyWebPrice <= 12000) websiteTier = 'basic';
    else if (legacyWebPrice <= 22000) websiteTier = 'standard';
    else if (legacyWebPrice <= 33000) websiteTier = 'growth';
    else websiteTier = 'pro';
  }

  let websiteType = order.websiteType || 'Business / Corporate Website';
  let websiteScope = order.websiteScope || '';
  if (!websiteScope && order.webDetails) {
    const parts = order.webDetails.split(' — ');
    if (parts.length >= 2) {
      websiteType = parts[0].trim();
      websiteScope = parts.slice(1).join(' — ').trim();
    } else {
      websiteScope = order.webDetails;
    }
  }

  let buildingType = order.buildingType || 'Residential Building';
  let floorPlanScope = order.floorPlanScope || '';
  if (!floorPlanScope && order.floorPlanDetails) {
    const parts = order.floorPlanDetails.split(' — ');
    if (parts.length >= 2) {
      buildingType = parts[0].replace(/\s*\([^)]*\)\s*$/, '').trim() || buildingType;
      floorPlanScope = parts.slice(1).join(' — ').trim();
    } else {
      floorPlanScope = order.floorPlanDetails;
    }
  }

  return {
    category: order.category || 'web',
    websiteTier,
    websiteType,
    websiteScope,
    buildingType,
    vastuPreference: order.vastuPreference || VASTU_OPTIONS[0],
    plotAreaSqft: order.areaSqft || 1000,
    floorPlanScope,
    startDate: order.startDate || getTomorrowDate(),
    notes: order.notes || ''
  };
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================
export default function App() {
  // Active service tab ('web' | 'floorplan')
  const [activeServiceTab, setActiveServiceTab] = useState(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#floor-maps') {
      return 'floorplan';
    }
    return 'web';
  });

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
  const [generatedOtp, setGeneratedOtp] = useState(null);
  const [otpInput, setOtpInput] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [otpMode, setOtpMode] = useState('live');

  // Booking form & active package highlight state (defaults to 'standard')
  const [serviceCategory, setServiceCategory] = useState('web');
  const [websiteTier, setWebsiteTier] = useState('standard');
  const [websiteType, setWebsiteType] = useState('Business / Corporate Website');
  const [websiteScope, setWebsiteScope] = useState('');
  const [buildingType, setBuildingType] = useState('Residential Building');
  const [vastuPreference, setVastuPreference] = useState(VASTU_OPTIONS[0]);
  const [plotAreaSqft, setPlotAreaSqft] = useState(1000);
  const [floorPlanScope, setFloorPlanScope] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [startDate, setStartDate] = useState(getTomorrowDate);
  const [projectNotes, setProjectNotes] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);

  // Payment state
  const [pendingBookingData, setPendingBookingData] = useState(null);
  const [payMethod, setPayMethod] = useState('direct_upi');
  const [upiUtrInput, setUpiUtrInput] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);

  // Orders & Edit Order state
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [editingOrder, setEditingOrder] = useState(null);
  const [editCategory, setEditCategory] = useState('web');
  const [editWebsiteTier, setEditWebsiteTier] = useState('standard');
  const [editWebsiteType, setEditWebsiteType] = useState('Business / Corporate Website');
  const [editWebsiteScope, setEditWebsiteScope] = useState('');
  const [editBuildingType, setEditBuildingType] = useState('Residential Building');
  const [editVastuPreference, setEditVastuPreference] = useState(VASTU_OPTIONS[0]);
  const [editPlotAreaSqft, setEditPlotAreaSqft] = useState(1000);
  const [editFloorPlanScope, setEditFloorPlanScope] = useState('');
  const [editStartDate, setEditStartDate] = useState(getTomorrowDate);
  const [editNotes, setEditNotes] = useState('');
  const [editExtraUtr, setEditExtraUtr] = useState('');
  const [updatingOrder, setUpdatingOrder] = useState(false);

  // Browser tab title & </> favicon
  useEffect(() => {
    document.title = "Let's Develop";

    const svgIcon = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
        <rect width="64" height="64" rx="14" fill="#1d63ed"/>
        <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle"
              font-family="monospace" font-weight="700" font-size="28" fill="#ffffff">&lt;/&gt;</text>
      </svg>
    `.trim();

    let link = document.querySelector("link[rel~='icon']");
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.type = 'image/svg+xml';
    link.href = `data:image/svg+xml,${encodeURIComponent(svgIcon)}`;
  }, []);

  // Keep active tab synced with browser hash navigation (#website-development / #floor-maps)
  useEffect(() => {
    const syncTabFromHash = () => {
      if (window.location.hash === '#floor-maps') {
        setActiveServiceTab('floorplan');
      } else if (window.location.hash === '#website-development') {
        setActiveServiceTab('web');
      }
    };
    window.addEventListener('hashchange', syncTabFromHash);
    return () => window.removeEventListener('hashchange', syncTabFromHash);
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
        setEditingOrder(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // --------------------------------------------------------------------------
  // Tab Navigation Helper (Redirects to Website Development or Floor Maps Tab)
  // --------------------------------------------------------------------------
  const navigateToServiceTab = (tab, shouldScroll = true) => {
    setActiveServiceTab(tab);
    setNavOpen(false);

    const targetHash = tab === 'floorplan' ? '#floor-maps' : '#website-development';
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, '', targetHash);
    }

    if (shouldScroll) {
      const el = document.getElementById('services');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // --------------------------------------------------------------------------
  // Dynamic Price Calculation (New Booking & Order Update)
  // --------------------------------------------------------------------------
  const showWeb = serviceCategory === 'web' || serviceCategory === 'both';
  const showFloorPlan = serviceCategory === 'floorplan' || serviceCategory === 'both';

  const pricing = useMemo(
    () => calculateServicePricing(serviceCategory, websiteTier, plotAreaSqft),
    [serviceCategory, websiteTier, plotAreaSqft]
  );

  const editShowWeb = editCategory === 'web' || editCategory === 'both';
  const editShowFloorPlan = editCategory === 'floorplan' || editCategory === 'both';

  const editPricing = useMemo(
    () => calculateServicePricing(editCategory, editWebsiteTier, editPlotAreaSqft),
    [editCategory, editWebsiteTier, editPlotAreaSqft]
  );

  const editAlreadyPaid = editingOrder ? Number(editingOrder.paidAmount ?? editingOrder.price ?? 0) : 0;
  const editPriceDiff = editingOrder ? editPricing.total - editAlreadyPaid : 0;
  const editExpectedDelivery = editingOrder
    ? getExpectedDeliveryDate(editStartDate, editPricing.deliveryDays)
    : '';

  const editBalanceUpiUri =
    editingOrder && editPriceDiff > 0
      ? `upi://pay?pa=${encodeURIComponent(CONFIG.merchantUpiId)}&pn=${encodeURIComponent(CONFIG.merchantPayeeName)}&am=${editPriceDiff}&cu=INR&tn=${encodeURIComponent(`${editingOrder.orderNumber}-UPD`)}`
      : '#';

  const handleSelectPlan = (category, tierKey = null) => {
    setServiceCategory(category);
    if (tierKey && WEB_TIERS[tierKey]) {
      setWebsiteTier(tierKey);
    }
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
              isNew: true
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
  // Edit / Update Existing Order Handlers
  // --------------------------------------------------------------------------
  const openEditOrderModal = order => {
    const defaults = extractOrderEditDefaults(order);
    setEditingOrder(order);
    setEditCategory(defaults.category);
    setEditWebsiteTier(defaults.websiteTier);
    setEditWebsiteType(defaults.websiteType);
    setEditWebsiteScope(defaults.websiteScope);
    setEditBuildingType(defaults.buildingType);
    setEditVastuPreference(defaults.vastuPreference);
    setEditPlotAreaSqft(defaults.plotAreaSqft);
    setEditFloorPlanScope(defaults.floorPlanScope);
    setEditStartDate(defaults.startDate);
    setEditNotes(defaults.notes);
    setEditExtraUtr('');
  };

  const handleSaveOrderUpdate = async e => {
    e.preventDefault();
    if (!editingOrder) return;

    if (editShowWeb && !editWebsiteScope.trim()) {
      alert('Please enter your Desired Domain / Business Name for the website.');
      return;
    }
    if (editShowFloorPlan && !editFloorPlanScope.trim()) {
      alert('Please enter your Plot Dimensions, Facing & Number of Floors.');
      return;
    }

    const extraUtr = editExtraUtr.trim();
    if (extraUtr && !/^[a-zA-Z0-9]{10,20}$/.test(extraUtr)) {
      alert('Please enter a valid 12-digit UPI UTR Reference Number (or leave blank to pay balance later).');
      return;
    }

    const updatedWebDetails = editShowWeb
      ? `[${editPricing.tier.name} - ${formatINR(editPricing.tier.price)}] ${editWebsiteType} — ${editWebsiteScope.trim()}`
      : null;

    const updatedFloorPlanDetails = editShowFloorPlan
      ? `${editBuildingType} (${editPricing.area.toLocaleString('en-IN')} sq.ft | ${editVastuPreference}) — ${editFloorPlanScope.trim()}`
      : null;

    let updatedPaidAmount = editAlreadyPaid;
    let updatedBalanceDue = editPriceDiff;
    let updatedStatus = editingOrder.status || 'Order Updated';
    let updatedPaymentRef = editingOrder.paymentRef || '';
    let updatedPaymentMethod = editingOrder.paymentMethod || '';

    if (editPriceDiff > 0) {
      if (extraUtr) {
        updatedPaidAmount = editPricing.total;
        updatedBalanceDue = 0;
        updatedStatus = 'Updated (Additional UTR Submitted)';
        updatedPaymentRef = updatedPaymentRef
          ? `${updatedPaymentRef}, Balance UTR: ${extraUtr}`
          : extraUtr;
        updatedPaymentMethod = `${updatedPaymentMethod} + Balance UPI (${extraUtr})`;
      } else {
        updatedStatus = `Updated (Balance Due: ${formatINR(editPriceDiff)})`;
      }
    } else if (editPriceDiff < 0) {
      updatedStatus = `Updated (Refund/Credit: ${formatINR(Math.abs(editPriceDiff))})`;
    } else {
      updatedStatus = 'Updated (No Price Change)';
    }

    const updatePayload = {
      category: editPricing.category,
      serviceName: editPricing.serviceName,
      turnaround: editPricing.turnaround,
      websiteTier: editShowWeb ? editPricing.tier.id : null,
      websiteTierName: editShowWeb ? editPricing.tier.name : null,
      festivalUpdatesIncluded: editShowWeb ? editPricing.tier.festivalUpdates : 0,
      websiteType: editShowWeb ? editWebsiteType : null,
      websiteScope: editShowWeb ? editWebsiteScope.trim() : null,
      webDetails: updatedWebDetails,
      buildingType: editShowFloorPlan ? editBuildingType : null,
      vastuPreference: editShowFloorPlan ? editVastuPreference : null,
      floorPlanScope: editShowFloorPlan ? editFloorPlanScope.trim() : null,
      floorPlanDetails: updatedFloorPlanDetails,
      areaSqft: editPricing.area,
      webCost: editPricing.webCost,
      floorPlanCost: editPricing.floorPlanCost,
      startDate: editStartDate,
      expectedDeliveryDate: editExpectedDelivery,
      notes: editNotes.trim(),
      previousPrice: editingOrder.price,
      price: editPricing.total,
      paidAmount: updatedPaidAmount,
      balanceDue: updatedBalanceDue,
      paymentRef: updatedPaymentRef,
      paymentMethod: updatedPaymentMethod,
      status: updatedStatus,
      lastUpdatedDate: new Date().toISOString().split('T')[0],
      updatedAtMs: Date.now()
    };

    setUpdatingOrder(true);
    try {
      if (editingOrder.id) {
        await updateDoc(doc(db, 'orders', editingOrder.id), {
          ...updatePayload,
          updatedAt: serverTimestamp()
        });
      }

      const cached = JSON.parse(localStorage.getItem('ld_orders') || '[]');
      const nextCached = cached.map(o =>
        o.orderNumber === editingOrder.orderNumber ? { ...o, ...updatePayload } : o
      );
      localStorage.setItem('ld_orders', JSON.stringify(nextCached));

      const refreshedOrder = { ...editingOrder, ...updatePayload };
      setEditingOrder(null);
      await fetchUserOrders();

      const waLines = [
        `Hello Let's Develop! Order Update Request:`,
        `Order Number: ${refreshedOrder.orderNumber}`,
        `Updated Service: ${refreshedOrder.serviceName}`,
        refreshedOrder.webDetails ? `Website: ${refreshedOrder.webDetails}` : null,
        refreshedOrder.floorPlanDetails ? `Floor Map: ${refreshedOrder.floorPlanDetails}` : null,
        `Updated Total Price: ${formatINR(refreshedOrder.price)}`,
        `Already Paid: ${formatINR(refreshedOrder.paidAmount)}`,
        refreshedOrder.balanceDue > 0
          ? `Balance Payable: ${formatINR(refreshedOrder.balanceDue)}`
          : refreshedOrder.balanceDue < 0
            ? `Refund/Credit Adjustment: ${formatINR(Math.abs(refreshedOrder.balanceDue))}`
            : `Price Difference: ₹0`,
        extraUtr ? `Additional UTR Submitted: ${extraUtr}` : null,
        `New Expected Delivery: ${refreshedOrder.expectedDeliveryDate}`,
        refreshedOrder.notes ? `Notes: ${refreshedOrder.notes}` : null
      ].filter(Boolean);

      if (
        window.confirm(
          `Order ${refreshedOrder.orderNumber} updated! New Total: ${formatINR(refreshedOrder.price)}.\nClick OK to notify Let's Develop on WhatsApp (+91 77658 95851).`
        )
      ) {
        window.open(
          `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(waLines.join('\n'))}`,
          '_blank'
        );
      }
    } catch (err) {
      console.error('Failed to update order in Firestore:', err);
      alert(
        'Could not update the order in Firebase. Make sure your Firestore rules allow updates on the orders collection.'
      );
    } finally {
      setUpdatingOrder(false);
    }
  };

  // --------------------------------------------------------------------------
  // PDF Invoice Generator
  // --------------------------------------------------------------------------
  const downloadOrderInvoicePdf = order => {
    const invoiceWin = window.open('', '_blank', 'width=820,height=740');
    if (!invoiceWin) {
      alert('Pop-up blocked. Please allow pop-ups for this site to download the PDF invoice.');
      return;
    }

    const paidAmount = Number(order.paidAmount ?? order.price ?? 0);
    const balanceDue = Number(order.balanceDue ?? (order.price - paidAmount));

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Invoice - ${escapeHtml(order.orderNumber)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #0f172a; margin: 32px; line-height: 1.5; }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #1d63ed; padding-bottom: 16px; margin-bottom: 24px; }
    .brand { font-size: 22px; font-weight: 700; color: #1d63ed; }
    .meta { text-align: right; font-size: 13px; color: #475569; }
    .grid { display: flex; justify-content: space-between; gap: 24px; margin-bottom: 24px; }
    .box { flex: 1; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; font-size: 14px; }
    .box h4 { margin: 0 0 8px; font-size: 12px; text-transform: uppercase; color: #64748b; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    th, td { border: 1px solid #e2e8f0; padding: 12px; text-align: left; font-size: 14px; }
    th { background: #f1f5f9; }
    .total-row td { font-weight: 700; font-size: 15px; background: #eff6ff; }
    .terms { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; font-size: 12px; color: #475569; margin-top: 16px; }
    .terms strong { color: #0f172a; }
    .footer { margin-top: 20px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 12px; }
    @media print { body { margin: 16px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">Let&rsquo;s Develop</div>
      <div style="font-size:13px;color:#475569;">Technology &amp; Vastu Architectural Design Solutions</div>
      <div style="font-size:12px;color:#64748b;">Punpun, Patna - 804453 | +91 93993 75483 | shantanu001111@gmail.com</div>
    </div>
    <div class="meta">
      <div><strong>INVOICE</strong></div>
      <div>Order #: <strong>${escapeHtml(order.orderNumber)}</strong></div>
      <div>Order Date: ${escapeHtml(order.orderDate)}</div>
      ${order.lastUpdatedDate ? `<div>Last Updated: ${escapeHtml(order.lastUpdatedDate)}</div>` : ''}
      <div>Expected Delivery: ${escapeHtml(order.expectedDeliveryDate)}</div>
      <div>Status: ${escapeHtml(order.status)}</div>
    </div>
  </div>

  <div class="grid">
    <div class="box">
      <h4>Billed To</h4>
      <div><strong>${escapeHtml(order.name)}</strong></div>
      <div>Phone: ${escapeHtml(order.phone)}</div>
      <div>Email: ${escapeHtml(order.email)}</div>
    </div>
    <div class="box">
      <h4>Payment Details</h4>
      <div>Method: ${escapeHtml(order.paymentMethod)}</div>
      <div>Reference / UTR: ${escapeHtml(order.paymentRef || '-')}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Service &amp; Scope</th>
        <th>Turnaround &amp; Support</th>
        <th style="text-align:right;">Amount</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>
          <div><strong>${escapeHtml(order.serviceName)}</strong></div>
          ${order.webDetails ? `<div style="font-size:13px;color:#1d63ed;">Website: ${escapeHtml(order.webDetails)}</div>` : ''}
          ${order.floorPlanDetails ? `<div style="font-size:13px;color:#0d9488;">Floor Map: ${escapeHtml(order.floorPlanDetails)}</div>` : ''}
          ${order.notes ? `<div style="font-size:13px;color:#475569;">Notes: ${escapeHtml(order.notes)}</div>` : ''}
        </td>
        <td>${escapeHtml(order.turnaround || '7 Days Delivery')}</td>
        <td style="text-align:right;">${escapeHtml(formatINR(order.price))}</td>
      </tr>
      <tr class="total-row">
        <td colspan="2" style="text-align:right;">Order Total</td>
        <td style="text-align:right;">${escapeHtml(formatINR(order.price))}</td>
      </tr>
      <tr>
        <td colspan="2" style="text-align:right;">Amount Paid</td>
        <td style="text-align:right;">${escapeHtml(formatINR(paidAmount))}</td>
      </tr>
      ${
        balanceDue !== 0
          ? `<tr>
              <td colspan="2" style="text-align:right;"><strong>${balanceDue > 0 ? 'Balance Payable' : 'Refund / Credit Adjustment'}</strong></td>
              <td style="text-align:right;"><strong>${escapeHtml(formatINR(Math.abs(balanceDue)))}</strong></td>
            </tr>`
          : ''
      }
    </tbody>
  </table>

  <div class="terms">
    <strong>Terms &amp; Conditions Summary:</strong>
    (1) Website packages include complimentary festival theme/visual updates within 1 year per selected tier (Basic: 0, Standard: 4, Growth: 8, Complete Pro: 12; visual adjustments only).
    (2) Vastu-compliant Architectural Floor Maps are one-time design deliverables (₹10/sq.ft, 7 days delivery) with no ongoing updates.
    (3) Digital marketing, SEO, social media management, paid ads, and lead generation are not provided.
    (4) All payments are strictly non-refundable once development or drafting begins.
    (5) Third-party domain, hosting, and server downtime (e.g., GoDaddy, Hostinger) must be resolved directly with the respective vendor.
    Subject to Patna, Bihar jurisdiction.
  </div>

  <div class="footer">
    Thank you for choosing Let&rsquo;s Develop. For support or WhatsApp updates, contact +91 77658 95851.
  </div>

  <script>
    window.onload = function () {
      window.print();
    };
  </script>
</body>
</html>`;

    invoiceWin.document.open();
    invoiceWin.document.write(html);
    invoiceWin.document.close();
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

    if (!termsAccepted) {
      alert('Please read and agree to the Terms & Conditions before proceeding to payment.');
      return;
    }

    const orderNumber = 'LD-' + Math.floor(100000 + Math.random() * 900000);
    const expectedDeliveryDate = getExpectedDeliveryDate(
      startDate,
      pricing.deliveryDays
    );

    const webDetails = showWeb
      ? `[${pricing.tier.name} - ${formatINR(pricing.tier.price)}] ${websiteType} — ${websiteScope.trim()}`
      : null;

    const floorPlanDetails = showFloorPlan
      ? `${buildingType} (${pricing.area.toLocaleString('en-IN')} sq.ft | ${vastuPreference}) — ${floorPlanScope.trim()}`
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
      paidAmount: pricing.total,
      balanceDue: 0,
      termsAccepted: true,

      userKey: normalizePhone(currentUser.phone || currentUser.contact),
      startDate,
      category: pricing.category,
      serviceName: pricing.serviceName,
      turnaround: pricing.turnaround,
      websiteTier: showWeb ? pricing.tier.id : null,
      websiteTierName: showWeb ? pricing.tier.name : null,
      festivalUpdatesIncluded: showWeb ? pricing.tier.festivalUpdates : 0,
      websiteType: showWeb ? websiteType : null,
      websiteScope: showWeb ? websiteScope.trim() : null,
      webDetails,
      buildingType: showFloorPlan ? buildingType : null,
      vastuPreference: showFloorPlan ? vastuPreference : null,
      floorPlanScope: showFloorPlan ? floorPlanScope.trim() : null,
      floorPlanDetails,
      areaSqft: pricing.area,
      webCost: pricing.webCost,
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
    setTermsAccepted(false);
    setStartDate(getTomorrowDate());

    setOrdersModalOpen(true);
    await fetchUserOrders();

    const waLines = [
      `Hello Let's Develop! New Paid Booking:`,
      `Order Number: ${completedOrder.orderNumber}`,
      `Service: ${completedOrder.serviceName}`,
      completedOrder.webDetails ? `Website: ${completedOrder.webDetails}` : null,
      completedOrder.floorPlanDetails ? `Floor Map: ${completedOrder.floorPlanDetails}` : null,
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
            <button
              type="button"
              className="nav-link-btn"
              style={
                activeServiceTab === 'web'
                  ? { color: '#1d63ed', fontWeight: 700 }
                  : undefined
              }
              onClick={() => navigateToServiceTab('web')}
            >
              Website Development
            </button>
            <button
              type="button"
              className="nav-link-btn"
              style={
                activeServiceTab === 'floorplan'
                  ? { color: '#0d9488', fontWeight: 700 }
                  : undefined
              }
              onClick={() => navigateToServiceTab('floorplan')}
            >
              Floor Maps (Vastu)
            </button>
            <a href="#exclusions" onClick={() => setNavOpen(false)}>Policies &amp; Terms</a>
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
              Let’s Develop &mdash; Website Development &amp; Vastu Architectural Floor Maps
            </div>
            <h1>We Build Your Digital &amp; Vastu Architectural Design Ideas.</h1>
            <p>
              Flexible website packages starting at <strong>₹10,000</strong> up to full custom web
              applications at <strong>₹40,000</strong>, alongside precision residential &amp;
              commercial <strong>floor maps designed according to Vastu</strong> at{' '}
              <strong>₹10/sq.ft</strong>.
            </p>
            <div className="hero-cta">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigateToServiceTab('web')}
              >
                Website Development
              </button>
              <button
                type="button"
                className="btn btn-civil"
                onClick={() => navigateToServiceTab('floorplan')}
              >
                Vastu Floor Maps (₹10/sq.ft)
              </button>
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
                <strong>Websites from ₹10,000</strong>
                <span>4 Tiers: ₹10k • ₹18k • ₹28k • ₹40k</span>
              </div>
              <div>
                <strong>Vastu Floor Maps • ₹10/Sq.Ft</strong>
                <span>According to Vastu • 7 Days Delivery</span>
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
                <div
                  className="preview-box web-box"
                  role="button"
                  tabIndex={0}
                  style={{ cursor: 'pointer' }}
                  onClick={() => navigateToServiceTab('web')}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') navigateToServiceTab('web');
                  }}
                >
                  <span className="tag">Click to Open Tab &bull; 3 to 7 Days</span>
                  <h4>Website Development &mdash; ₹10,000 to ₹40,000</h4>
                  <p>
                    Start at <strong>₹10,000</strong> (Basic), upgrade to{' '}
                    <strong>₹18,000</strong> (Standard) or <strong>₹28,000</strong> (Booking), or
                    get everything at <strong>₹40,000</strong> (Complete Pro + 12 festival updates).
                  </p>
                </div>
                <div
                  className="preview-box civil-box"
                  role="button"
                  tabIndex={0}
                  style={{ cursor: 'pointer' }}
                  onClick={() => navigateToServiceTab('floorplan')}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') navigateToServiceTab('floorplan');
                  }}
                >
                  <span className="tag civil">Click to Open Tab &bull; Vastu Compliant</span>
                  <h4>Vastu Architectural Floor Maps &mdash; ₹10/sq.ft</h4>
                  <p>
                    Residential and commercial floor maps designed strictly{' '}
                    <strong>according to Vastu Shastra</strong> with civil engineering precision.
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

      {/* Services Section — Tab-Wise View (Website Development | Vastu Floor Maps) */}
      <section id="services" className="section">
        <div className="container">
          {/* Tab Bar */}
          <div
            role="tablist"
            aria-label="Service Categories"
            style={{
              display: 'flex',
              justifyContent: 'center',
              gap: 12,
              flexWrap: 'wrap',
              marginBottom: 32
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeServiceTab === 'web'}
              onClick={() => navigateToServiceTab('web', false)}
              style={{
                padding: '13px 24px',
                borderRadius: 10,
                fontWeight: 700,
                fontSize: '0.98rem',
                cursor: 'pointer',
                border:
                  activeServiceTab === 'web'
                    ? '2px solid #1d63ed'
                    : '1px solid #cbd5e1',
                background: activeServiceTab === 'web' ? '#1d63ed' : '#ffffff',
                color: activeServiceTab === 'web' ? '#ffffff' : '#0f172a',
                boxShadow:
                  activeServiceTab === 'web'
                    ? '0 8px 20px rgba(29, 99, 237, 0.22)'
                    : 'none',
                transition: 'all 0.2s ease'
              }}
            >
              &lt;/&gt; Website Development (₹10k – ₹40k)
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeServiceTab === 'floorplan'}
              onClick={() => navigateToServiceTab('floorplan', false)}
              style={{
                padding: '13px 24px',
                borderRadius: 10,
                fontWeight: 700,
                fontSize: '0.98rem',
                cursor: 'pointer',
                border:
                  activeServiceTab === 'floorplan'
                    ? '2px solid #0d9488'
                    : '1px solid #cbd5e1',
                background: activeServiceTab === 'floorplan' ? '#0d9488' : '#ffffff',
                color: activeServiceTab === 'floorplan' ? '#ffffff' : '#0f172a',
                boxShadow:
                  activeServiceTab === 'floorplan'
                    ? '0 8px 20px rgba(13, 148, 136, 0.22)'
                    : 'none',
                transition: 'all 0.2s ease'
              }}
            >
              &#9635; Floor Maps According to Vastu (₹10/sq.ft)
            </button>
          </div>

          {/* TAB 1: WEBSITE DEVELOPMENT */}
          {activeServiceTab === 'web' && (
            <div id="website-development" role="tabpanel">
              <div className="section-header">
                <span className="section-tag">Website Development Packages</span>
                <h2>Choose a Website Plan That Fits Your Stage</h2>
                <p>
                  Click any plan card below to highlight and compare its features. Start lean at
                  ₹10,000 or unlock full web-app capabilities at ₹40,000.
                </p>
              </div>

              {/* 4-Tier Website Pricing Cards (Dynamic Blue Highlight) */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                  gap: 20,
                  marginBottom: 32
                }}
              >
                {WEB_TIER_LIST.map((tier, idx) => {
                  const isSelected = websiteTier === tier.id;

                  return (
                    <article
                      key={tier.id}
                      onClick={() => {
                        setServiceCategory('web');
                        setWebsiteTier(tier.id);
                      }}
                      className={`service-card ${isSelected ? 'featured' : ''}`}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        border: isSelected ? '2px solid #1d63ed' : '1px solid #e2e8f0',
                        boxShadow: isSelected
                          ? '0 10px 26px rgba(29, 99, 237, 0.14)'
                          : undefined,
                        cursor: 'pointer',
                        transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
                        position: 'relative'
                      }}
                    >
                      <div>
                        <div
                          className="card-badge"
                          style={
                            isSelected
                              ? { background: '#1d63ed', color: '#ffffff' }
                              : undefined
                          }
                        >
                          {tier.badge}
                        </div>
                        <div className="service-icon web-icon">&lt;/&gt;</div>
                        <h3>
                          {idx + 1}. {tier.name}
                        </h3>
                        <div className="price-tag">
                          {formatINR(tier.price)} <span>/ one-time</span>
                        </div>
                        <p className="service-desc">{tier.summary}</p>
                        <ul className="feature-list">
                          {tier.features.map(item => (
                            <li key={item}>{item}</li>
                          ))}
                        </ul>
                      </div>

                      <button
                        type="button"
                        className={`btn ${isSelected ? 'btn-primary' : 'btn-outline'} btn-full select-plan-btn`}
                        style={{ marginTop: 16 }}
                        onClick={e => {
                          e.stopPropagation();
                          handleSelectPlan('web', tier.id);
                        }}
                      >
                        {isSelected
                          ? `Book ${tier.name} (${formatINR(tier.price)})`
                          : `Select ${tier.name} (${formatINR(tier.price)})`}
                      </button>
                    </article>
                  );
                })}
              </div>

              {/* Side-by-Side Feature Comparison Table */}
              <div
                style={{
                  overflowX: 'auto',
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: 12,
                  marginBottom: 24
                }}
              >
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '0.92rem',
                    minWidth: 680
                  }}
                >
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                      <th style={{ padding: '12px 14px', textAlign: 'left' }}>Feature</th>
                      {WEB_TIER_LIST.map(t => {
                        const isColSelected = websiteTier === t.id;
                        return (
                          <th
                            key={t.id}
                            onClick={() => {
                              setServiceCategory('web');
                              setWebsiteTier(t.id);
                            }}
                            style={{
                              padding: '12px 14px',
                              textAlign: 'left',
                              cursor: 'pointer',
                              background: isColSelected ? '#eff6ff' : undefined,
                              color: isColSelected ? '#1d63ed' : '#0f172a'
                            }}
                          >
                            {t.name} ({formatINR(t.price)})
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '10px 14px', fontWeight: 600 }}>Delivery Time</td>
                      {WEB_TIER_LIST.map(t => (
                        <td
                          key={t.id}
                          style={{
                            padding: '10px 14px',
                            background: websiteTier === t.id ? '#f8fbff' : undefined
                          }}
                        >
                          {t.deliveryDays} Days
                        </td>
                      ))}
                    </tr>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '10px 14px', fontWeight: 600 }}>Pages / Scale</td>
                      {WEB_TIER_LIST.map(t => (
                        <td
                          key={t.id}
                          style={{
                            padding: '10px 14px',
                            background: websiteTier === t.id ? '#f8fbff' : undefined
                          }}
                        >
                          {t.pages}
                        </td>
                      ))}
                    </tr>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '10px 14px', fontWeight: 600 }}>Catalogue / Gallery</td>
                      {WEB_TIER_LIST.map(t => (
                        <td
                          key={t.id}
                          style={{
                            padding: '10px 14px',
                            background: websiteTier === t.id ? '#f8fbff' : undefined
                          }}
                        >
                          {t.catalogue}
                        </td>
                      ))}
                    </tr>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '10px 14px', fontWeight: 600 }}>Forms &amp; Payments</td>
                      {WEB_TIER_LIST.map(t => (
                        <td
                          key={t.id}
                          style={{
                            padding: '10px 14px',
                            background: websiteTier === t.id ? '#f8fbff' : undefined
                          }}
                        >
                          {t.formsPayments}
                        </td>
                      ))}
                    </tr>
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '10px 14px', fontWeight: 600 }}>Admin Dashboard</td>
                      {WEB_TIER_LIST.map(t => (
                        <td
                          key={t.id}
                          style={{
                            padding: '10px 14px',
                            background: websiteTier === t.id ? '#f8fbff' : undefined
                          }}
                        >
                          {t.adminPortal}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td style={{ padding: '10px 14px', fontWeight: 600 }}>
                        Festival Theme Updates (1 Yr)
                      </td>
                      {WEB_TIER_LIST.map(t => (
                        <td
                          key={t.id}
                          style={{
                            padding: '10px 14px',
                            background: websiteTier === t.id ? '#f8fbff' : undefined
                          }}
                        >
                          {t.festivalUpdates > 0
                            ? `${t.festivalUpdates} Festivals Included`
                            : '0 (Paid Add-on)'}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: VASTU ARCHITECTURAL FLOOR MAPS */}
          {activeServiceTab === 'floorplan' && (
            <div id="floor-maps" role="tabpanel">
              <div className="section-header">
                <span className="section-tag">Vastu Architectural Floor Plan Design</span>
                <h2>Floor Maps Designed According to Vastu Shastra</h2>
                <p>
                  Residential, commercial, and mixed-use building floor maps crafted with civil
                  engineering precision, structural feasibility, and authentic Vastu alignment—at a
                  flat rate of ₹10 per sq.ft.
                </p>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                  gap: 24,
                  marginBottom: 24
                }}
              >
                <article
                  className="service-card featured civil-border"
                  style={{
                    border: '2px solid #0d9488',
                    boxShadow: '0 10px 26px rgba(13, 148, 136, 0.14)'
                  }}
                >
                  <div
                    className="card-badge civil-badge"
                    style={{ background: '#0d9488', color: '#ffffff' }}
                  >
                    Vastu Compliant &bull; 7 Days Delivery
                  </div>
                  <div className="service-icon civil-icon">&#9635;</div>
                  <h3>Architectural Floor Map According to Vastu</h3>
                  <div className="price-tag civil-price">
                    ₹10 <span>/ sq.ft (One-Time)</span>
                  </div>
                  <p className="service-desc">
                    Complete 2D dimensioned floor maps for East, West, North, or South-facing plots,
                    thoughtfully planned according to Vastu Shastra and practical site usability.
                  </p>
                  <ul className="feature-list">
                    <li>
                      <strong>Floor Map According to Vastu:</strong> Main entrance, kitchen
                      (Agni corner), pooja room (Ishan/NE), master bedroom (SW), staircase, toilets,
                      and ventilation planned as per Vastu guidelines
                    </li>
                    <li>
                      <strong>Building Types:</strong> Residential homes (G, G+1, G+2+), commercial
                      complexes, shops, and mixed-use layouts
                    </li>
                    <li>
                      <strong>Civil Precision:</strong> Accurate room dimensions, wall thicknesses,
                      setbacks, parking, and natural airflow optimization
                    </li>
                    <li>
                      <strong>Delivery Time:</strong> 7 Days | <strong>Flat Pricing:</strong> ₹10 per
                      sq.ft (min. 100 sq.ft; one-time deliverable with no recurring charges)
                    </li>
                  </ul>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
                    <button
                      type="button"
                      className="btn btn-civil btn-full select-plan-btn"
                      onClick={() => handleSelectPlan('floorplan')}
                    >
                      Calculate Sq.Ft &amp; Book Vastu Floor Map
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-full"
                      onClick={() => handleSelectPlan('both', websiteTier)}
                    >
                      Bundle with Website Package
                    </button>
                  </div>
                </article>

                <article
                  className="service-card"
                  style={{
                    border: '1px solid #e2e8f0',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between'
                  }}
                >
                  <div>
                    <div className="card-badge civil-badge">Vastu Planning Highlights</div>
                    <h3 style={{ marginTop: 12 }}>What Your Vastu Floor Map Covers</h3>
                    <p className="service-desc">
                      Every plot is unique. Share your plot dimensions, road facing direction, and
                      number of floors—our Civil Engineering Lead designs a balanced Vastu layout
                      without wasting usable carpet area.
                    </p>
                    <ul className="feature-list">
                      <li><strong>Main Entrance &amp; Facing:</strong> Auspicious gate/door placement for North, East, South, or West plots</li>
                      <li><strong>Kitchen &amp; Pooja Zone:</strong> Vastu-aligned kitchen, dining, and mandir positioning</li>
                      <li><strong>Bedrooms &amp; Living Area:</strong> Proper zoning for master suite, kids/guest rooms, and living hall</li>
                      <li><strong>Staircase, Toilets &amp; Ventilation:</strong> Correct directional placement with cross-ventilation &amp; daylight</li>
                      <li><strong>Custom Option:</strong> Choose 100% Vastu-Compliant, Flexible Vastu, or Modern Non-Vastu in the booking form</li>
                    </ul>
                  </div>

                  <div
                    style={{
                      marginTop: 16,
                      padding: 14,
                      background: '#f0fdfa',
                      border: '1px solid #99f6e4',
                      borderRadius: 10,
                      fontSize: '0.9rem',
                      color: '#115e59'
                    }}
                  >
                    <strong>Quick Cost Example:</strong> A 1,200 sq.ft Vastu floor map costs{' '}
                    <strong>₹12,000</strong> (1,200 × ₹10/sq.ft) with 7-day delivery.
                  </div>
                </article>
              </div>
            </div>
          )}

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

      {/* Excluded Services & Service Terms Policy */}
      <section id="exclusions" className="section bg-light">
        <div className="container">
          <div className="scope-box">
            <div className="scope-info">
              <span className="section-tag">Service Boundaries &amp; Terms</span>
              <h3>What We Will NOT Provide &amp; Key Policies</h3>
              <p>
                To maintain strict engineering quality and reliable 3-to-7 day delivery across all
                tiers, <strong>Let’s Develop</strong> focuses exclusively on software/web
                development and Vastu-compliant architectural floor plans.
              </p>
              <ul className="feature-list" style={{ marginTop: 14 }}>
                <li>
                  <strong>Tiered Festival Theme Updates (Websites Only):</strong>{' '}
                  {FESTIVAL_UPDATES_POLICY}
                </li>
                <li>
                  <strong>Floor Maps (One-Time Deliverable):</strong> Vastu-compliant architectural
                  floor maps are billed once at ₹10/sq.ft with no ongoing updates; major post-approval
                  redesigns are quoted separately.
                </li>
                <li>
                  <strong>60-Day Upgrade Flexibility (Websites):</strong> Clients starting on Basic
                  (₹10,000), Standard (₹18,000), or Growth (₹28,000) can upgrade to a higher tier
                  within 60 days by paying only the balance difference.
                </li>
                <li>
                  <strong>Strict No-Refund Policy:</strong> All payments are non-refundable once
                  development or drafting commences or the deliverable is created.
                </li>
                <li>
                  <strong>Third-Party Hosting &amp; Domains:</strong> Domain, hosting, SSL, and
                  server uptime (e.g., GoDaddy, Hostinger, etc.) are managed by third-party vendors;
                  any server downtime or renewal issue must be raised directly with that provider.
                </li>
              </ul>
            </div>
            <div className="not-provided-card">
              <h4>Excluded Services (Not Provided in Any Tier):</h4>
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
            <h2>Book Your Website or Vastu Floor Map</h2>
            <p>
              Select your Website tier (₹10,000 to ₹40,000), Vastu-Compliant Floor Map (₹10/sq.ft),
              or Both—the form options, delivery timeline, and total price update automatically.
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
                    <option value="web">Website Development (₹10,000 – ₹40,000)</option>
                    <option value="floorplan">
                      Vastu-Compliant Floor Map Design — ₹10 / sq.ft (7 Days)
                    </option>
                    <option value="both">Both (Website Development + Vastu Floor Map)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="turnaroundDisplay">Delivery &amp; Included Support</label>
                  <input
                    type="text"
                    id="turnaroundDisplay"
                    readOnly
                    value={pricing.turnaround}
                  />
                </div>
              </div>

              {/* Dynamic Website Options */}
              {showWeb && (
                <>
                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="websiteTier">Select Website Package Tier *</label>
                      <select
                        id="websiteTier"
                        value={websiteTier}
                        onChange={e => setWebsiteTier(e.target.value)}
                      >
                        {WEB_TIER_LIST.map(tier => (
                          <option key={tier.id} value={tier.id}>
                            {tier.shortLabel}
                          </option>
                        ))}
                      </select>
                    </div>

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
                        <option value="E-Commerce / Product Store">
                          E-Commerce / Product Store
                        </option>
                        <option value="Custom Web Application">Custom Web Application</option>
                        <option value="Portfolio / Service Booking Site">
                          Portfolio / Service Booking Site
                        </option>
                      </select>
                    </div>
                  </div>

                  <div className="form-group">
                    <label htmlFor="websiteScope">Desired Domain / Business Name *</label>
                    <input
                      type="text"
                      id="websiteScope"
                      placeholder="e.g., mybusiness.in - Furniture Showroom / Construction Firm"
                      value={websiteScope}
                      onChange={e => setWebsiteScope(e.target.value)}
                      required
                    />
                  </div>
                </>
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
                      <label htmlFor="vastuPreference">Vastu Compliance Preference *</label>
                      <select
                        id="vastuPreference"
                        value={vastuPreference}
                        onChange={e => setVastuPreference(e.target.value)}
                      >
                        {VASTU_OPTIONS.map(opt => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="form-row">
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
                    <div className="form-group">
                      <label htmlFor="rateDisplay">Floor Map Rate &amp; Delivery</label>
                      <input
                        type="text"
                        id="rateDisplay"
                        readOnly
                        value="₹10 / sq.ft • According to Vastu (7 Days)"
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label htmlFor="floorPlanScope">
                      Plot Dimensions, Road Facing &amp; Number of Floors *
                    </label>
                    <input
                      type="text"
                      id="floorPlanScope"
                      placeholder="e.g., 30x40 ft East-Facing, G+1 Floors, Vastu 3BHK + Parking, Patna"
                      value={floorPlanScope}
                      onChange={e => setFloorPlanScope(e.target.value)}
                      required
                    />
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
                  placeholder={pricing.notesPlaceholder}
                  value={projectNotes}
                  onChange={e => setProjectNotes(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginTop: 8 }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    fontWeight: 400,
                    fontSize: '0.88rem',
                    cursor: 'pointer'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={e => setTermsAccepted(e.target.checked)}
                    style={{ width: 'auto', marginTop: 4 }}
                    required
                  />
                  <span>
                    I agree to Let&rsquo;s Develop&rsquo;s Terms &amp; Conditions:{' '}
                    {showWeb ? (
                      <>
                        Selected package (<strong>{pricing.tier.name}</strong>) includes{' '}
                        <strong>
                          {pricing.tier.festivalUpdates} complimentary festival-based theme/visual
                          updates
                        </strong>{' '}
                        within 1 year (visual adjustments only; no free feature additions),{' '}
                      </>
                    ) : null}
                    {showFloorPlan ? (
                      <>
                        Vastu-compliant architectural floor maps are one-time deliverables with no
                        ongoing updates,{' '}
                      </>
                    ) : null}
                    marketing/SEO services are excluded, payments are strictly non-refundable once
                    created, and third-party hosting/domain downtime (e.g., GoDaddy) is handled
                    directly with the hosting vendor.
                  </span>
                </label>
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
                <p>Call or message us directly on WhatsApp to discuss your website or Vastu floor map.</p>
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
                  <li><strong>Pick Package:</strong> Choose a Website tier, Vastu Floor Map, or Both.</li>
                  <li><strong>Pay Online:</strong> Complete payment via Direct UPI or Razorpay.</li>
                  <li><strong>Fast Delivery:</strong> 3–7 days depending on selected service.</li>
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
              Qualified engineering expertise across custom web applications and Vastu-compliant
              architectural building floor plans.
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
                  Developers—specializing in Vastu-compliant residential and commercial floor maps,
                  structural feasibility, and building code compliance.
                </p>
                <div className="tags-cloud">
                  <span>Vastu Floor Maps</span>
                  <span>Residential Layouts</span>
                  <span>Commercial Layouts</span>
                  <span>Structural Feasibility</span>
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
              Let’s Develop &mdash; Technology &amp; Vastu Architectural Design Solutions.
              Professional business websites (₹10,000 – ₹40,000), web applications, and
              Vastu-compliant residential/commercial floor maps (₹10/sq.ft).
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
              <li>
                <a
                  href="#website-development"
                  onClick={e => {
                    e.preventDefault();
                    navigateToServiceTab('web');
                  }}
                >
                  Website Development (₹10k – ₹40k)
                </a>
              </li>
              <li>
                <a
                  href="#floor-maps"
                  onClick={e => {
                    e.preventDefault();
                    navigateToServiceTab('floorplan');
                  }}
                >
                  Vastu Floor Maps (₹10/sq.ft)
                </a>
              </li>
              <li><a href="#exclusions">Policies &amp; Terms</a></li>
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
                <p><strong>Floor Map:</strong> {pendingBookingData.floorPlanDetails}</p>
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
                  No bookings found for your account yet. Select a Website package, Vastu Floor Map,
                  or Both to create your first order.
                </p>
              ) : (
                orders.map(order => {
                  const paidAmt = Number(order.paidAmount ?? order.price ?? 0);
                  const balanceDue = Number(order.balanceDue ?? (order.price - paidAmt));

                  return (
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
                        {order.lastUpdatedDate ? ` (Updated: ${order.lastUpdatedDate})` : ''}
                      </p>
                      {order.webDetails && (
                        <p style={{ fontSize: '0.88rem', color: '#1d63ed' }}>
                          <strong>Website:</strong> {order.webDetails} ({order.turnaround})
                        </p>
                      )}
                      {order.floorPlanDetails && (
                        <p style={{ fontSize: '0.88rem', color: '#0d9488' }}>
                          <strong>Floor Map:</strong> {order.floorPlanDetails} @ ₹10/sq.ft (7 Days)
                        </p>
                      )}
                      {order.notes && (
                        <p style={{ fontSize: '0.85rem', color: '#475569' }}>
                          <strong>Notes:</strong> {order.notes}
                        </p>
                      )}
                      <p style={{ fontSize: '0.95rem', marginTop: 6 }}>
                        <strong>Total Price:</strong> {formatINR(order.price)} via {order.paymentMethod}
                      </p>
                      {balanceDue > 0 && (
                        <p style={{ fontSize: '0.86rem', color: '#b45309' }}>
                          <strong>Balance Payable:</strong> {formatINR(balanceDue)} (Already Paid:{' '}
                          {formatINR(paidAmt)})
                        </p>
                      )}
                      {balanceDue < 0 && (
                        <p style={{ fontSize: '0.86rem', color: '#0f766e' }}>
                          <strong>Refund / Credit Adjustment:</strong>{' '}
                          {formatINR(Math.abs(balanceDue))} (Paid: {formatINR(paidAmt)})
                        </p>
                      )}
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => openEditOrderModal(order)}
                        >
                          Edit / Upgrade Order
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => downloadOrderInvoicePdf(order)}
                        >
                          Download PDF Invoice
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit / Update Existing Order Modal */}
      {editingOrder && (
        <div
          className="modal-backdrop"
          onClick={e => {
            if (e.target === e.currentTarget) setEditingOrder(null);
          }}
        >
          <div className="modal-card modal-wide">
            <button
              type="button"
              className="modal-close"
              onClick={() => setEditingOrder(null)}
            >
              &times;
            </button>
            <h3>Update / Upgrade Order &mdash; {editingOrder.orderNumber}</h3>
            <p className="modal-sub">
              Upgrade your website tier, modify website details, adjust Vastu floor map
              area/dimensions, or update start date. Your price and delivery date recalculate
              automatically.
            </p>

            <form onSubmit={handleSaveOrderUpdate}>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="editCategory">Service Selection *</label>
                  <select
                    id="editCategory"
                    value={editCategory}
                    onChange={e => setEditCategory(e.target.value)}
                    required
                  >
                    <option value="web">Website Development (₹10,000 – ₹40,000)</option>
                    <option value="floorplan">
                      Vastu-Compliant Floor Map Design — ₹10 / sq.ft (7 Days)
                    </option>
                    <option value="both">Both (Website Development + Vastu Floor Map)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="editStartDate">Preferred Start Date *</label>
                  <input
                    type="date"
                    id="editStartDate"
                    value={editStartDate}
                    onChange={e => setEditStartDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              {editShowWeb && (
                <>
                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="editWebsiteTier">Website Package Tier *</label>
                      <select
                        id="editWebsiteTier"
                        value={editWebsiteTier}
                        onChange={e => setEditWebsiteTier(e.target.value)}
                      >
                        {WEB_TIER_LIST.map(tier => (
                          <option key={tier.id} value={tier.id}>
                            {tier.shortLabel}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label htmlFor="editWebsiteType">Website Category *</label>
                      <select
                        id="editWebsiteType"
                        value={editWebsiteType}
                        onChange={e => setEditWebsiteType(e.target.value)}
                      >
                        <option value="Business / Corporate Website">
                          Business / Corporate Website
                        </option>
                        <option value="E-Commerce / Product Store">
                          E-Commerce / Product Store
                        </option>
                        <option value="Custom Web Application">Custom Web Application</option>
                        <option value="Portfolio / Service Booking Site">
                          Portfolio / Service Booking Site
                        </option>
                      </select>
                    </div>
                  </div>

                  <div className="form-group">
                    <label htmlFor="editWebsiteScope">Desired Domain / Business Name *</label>
                    <input
                      type="text"
                      id="editWebsiteScope"
                      placeholder="e.g., mybusiness.in - Construction Firm"
                      value={editWebsiteScope}
                      onChange={e => setEditWebsiteScope(e.target.value)}
                      required
                    />
                  </div>
                </>
              )}

              {editShowFloorPlan && (
                <>
                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="editBuildingType">Building Type *</label>
                      <select
                        id="editBuildingType"
                        value={editBuildingType}
                        onChange={e => setEditBuildingType(e.target.value)}
                      >
                        <option value="Residential Building">Residential Building</option>
                        <option value="Commercial Building">Commercial Building</option>
                        <option value="Mixed-Use (Residential + Commercial)">
                          Mixed-Use (Residential + Commercial)
                        </option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label htmlFor="editVastuPreference">Vastu Compliance Preference *</label>
                      <select
                        id="editVastuPreference"
                        value={editVastuPreference}
                        onChange={e => setEditVastuPreference(e.target.value)}
                      >
                        {VASTU_OPTIONS.map(opt => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label htmlFor="editPlotAreaSqft">
                        Updated Building Area (Sq.Ft @ ₹10/sq.ft) *
                      </label>
                      <input
                        type="number"
                        id="editPlotAreaSqft"
                        min="100"
                        step="10"
                        value={editPlotAreaSqft}
                        onChange={e => setEditPlotAreaSqft(e.target.value)}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label htmlFor="editFloorPlanScope">
                        Updated Plot Dimensions, Facing &amp; Floors *
                      </label>
                      <input
                        type="text"
                        id="editFloorPlanScope"
                        placeholder="e.g., 35x45 ft North-Facing, G+2 Floors, Patna"
                        value={editFloorPlanScope}
                        onChange={e => setEditFloorPlanScope(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="form-group">
                <label htmlFor="editNotes">Updated Requirements &amp; Notes</label>
                <input
                  type="text"
                  id="editNotes"
                  placeholder={editPricing.notesPlaceholder}
                  value={editNotes}
                  onChange={e => setEditNotes(e.target.value)}
                />
              </div>

              {/* Live Updated Price Summary */}
              <div className="order-summary-box" style={{ marginTop: 12 }}>
                <p><strong>Calculation:</strong> {editPricing.formulaLabel}</p>
                <p><strong>New Expected Delivery:</strong> {editExpectedDelivery}</p>
                <p><strong>Previously Paid:</strong> {formatINR(editAlreadyPaid)}</p>
                <p style={{ fontSize: '1.05rem', marginTop: 6 }}>
                  <strong>Updated Order Total:</strong> {formatINR(editPricing.total)}
                </p>
                {editPriceDiff > 0 ? (
                  <p style={{ color: '#b45309', marginTop: 4 }}>
                    <strong>Additional Balance Payable:</strong> {formatINR(editPriceDiff)}
                  </p>
                ) : editPriceDiff < 0 ? (
                  <p style={{ color: '#0f766e', marginTop: 4 }}>
                    <strong>Refund / Credit Difference:</strong> {formatINR(Math.abs(editPriceDiff))}
                  </p>
                ) : (
                  <p style={{ color: '#15803d', marginTop: 4 }}>
                    <strong>Price Difference:</strong> ₹0 (No additional payment required)
                  </p>
                )}
              </div>

              {/* Optional Balance UPI Payment Box if Price Increased */}
              {editPriceDiff > 0 && (
                <div className="upi-box" style={{ marginTop: 10 }}>
                  <p>
                    Pay Balance <strong>{formatINR(editPriceDiff)}</strong> to UPI ID:{' '}
                    <strong>{CONFIG.merchantUpiId}</strong> (optional now, or settle later)
                  </p>
                  <div style={{ margin: '8px 0', textAlign: 'center' }}>
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(editBalanceUpiUri)}`}
                      alt="Scan UPI QR for Balance"
                      style={{
                        width: 130,
                        height: 130,
                        borderRadius: 8,
                        border: '1px solid #cbd5e1'
                      }}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 4 }}>
                    <label htmlFor="editExtraUtr">
                      Balance Payment 12-Digit UPI UTR ID (Optional)
                    </label>
                    <input
                      type="text"
                      id="editExtraUtr"
                      maxLength={20}
                      placeholder="Enter UTR if paid now, or leave blank"
                      value={editExtraUtr}
                      onChange={e => setEditExtraUtr(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                <button
                  type="submit"
                  className="btn btn-primary btn-full"
                  disabled={updatingOrder}
                >
                  {updatingOrder ? 'Saving Changes...' : 'Save Order Update'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setEditingOrder(null)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
/*
git add .
git commit -m "Add 4 website pricing tiers (10k to 40k)"
git push
*/