import React from 'react';

export const WEB_TIERS = {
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

export const WEB_TIER_LIST = [
  WEB_TIERS.basic,
  WEB_TIERS.standard,
  WEB_TIERS.growth,
  WEB_TIERS.pro
];

export default function Website({
  selectedTier,
  onHighlightTier,
  onSelectPlan,
  formatINR
}) {
  return (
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
          const isSelected = selectedTier === tier.id;

          return (
            <article
              key={tier.id}
              onClick={() => onHighlightTier(tier.id)}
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
                  onSelectPlan('web', tier.id);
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
                const isColSelected = selectedTier === t.id;
                return (
                  <th
                    key={t.id}
                    onClick={() => onHighlightTier(t.id)}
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
                    background: selectedTier === t.id ? '#f8fbff' : undefined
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
                    background: selectedTier === t.id ? '#f8fbff' : undefined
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
                    background: selectedTier === t.id ? '#f8fbff' : undefined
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
                    background: selectedTier === t.id ? '#f8fbff' : undefined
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
                    background: selectedTier === t.id ? '#f8fbff' : undefined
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
                    background: selectedTier === t.id ? '#f8fbff' : undefined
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
  );
}