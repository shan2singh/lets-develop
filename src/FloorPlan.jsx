import React from 'react';

export const FLOORPLAN_RATE_PER_SQFT = 10;
export const FLOORPLAN_DELIVERY_DAYS = 7;

export const BUILDING_TYPES = [
  'Residential Building',
  'Commercial Building',
  'Mixed-Use (Residential + Commercial)'
];

export const VASTU_OPTIONS = [
  '100% Vastu-Compliant Floor Map (Included)',
  'Flexible Vastu + Modern Space Optimization',
  'Modern Layout Only (No Vastu Restriction)'
];

export default function FloorPlan({
  buildingType,
  onBuildingTypeChange,
  vastuPreference,
  onVastuPreferenceChange,
  plotAreaSqft,
  onPlotAreaSqftChange,
  onBookFloorPlan,
  onBundleWithWebsite,
  formatINR
}) {
  const safeArea = Math.max(100, Number(plotAreaSqft) || 1000);
  const estimatedCost = safeArea * FLOORPLAN_RATE_PER_SQFT;

  return (
    <div id="floor-maps" role="tabpanel">
      <div className="section-header">
        <span className="section-tag">Vastu Architectural Floor Plan Design</span>
        <h2>Floor Maps Designed According to Vastu Shastra</h2>
        <p>
          Residential, commercial, and mixed-use building floor maps crafted with civil
          engineering precision, structural feasibility, and authentic Vastu alignment—at a
          flat rate of ₹{FLOORPLAN_RATE_PER_SQFT} per sq.ft.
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
        {/* Main Vastu Floor Map Details Card */}
        <article
          className="service-card featured civil-border"
          style={{
            border: '2px solid #0d9488',
            boxShadow: '0 10px 26px rgba(13, 148, 136, 0.14)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between'
          }}
        >
          <div>
            <div
              className="card-badge civil-badge"
              style={{ background: '#0d9488', color: '#ffffff' }}
            >
              Vastu Compliant &bull; {FLOORPLAN_DELIVERY_DAYS} Days Delivery
            </div>
            <div className="service-icon civil-icon">&#9635;</div>
            <h3>Architectural Floor Map According to Vastu</h3>
            <div className="price-tag civil-price">
              ₹{FLOORPLAN_RATE_PER_SQFT} <span>/ sq.ft (One-Time)</span>
            </div>
            <p className="service-desc">
              Complete 2D dimensioned floor maps for East, West, North, or South-facing plots,
              thoughtfully planned according to Vastu Shastra and practical site usability.
            </p>
            <ul className="feature-list">
              <li>
                <strong>Floor Map According to Vastu:</strong> Main entrance, kitchen (Agni
                corner), pooja room (Ishan/NE), master bedroom (SW), staircase, toilets, and
                ventilation planned as per Vastu guidelines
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
                <strong>One-Time Deliverable:</strong> Flat ₹{FLOORPLAN_RATE_PER_SQFT}/sq.ft
                (min. 100 sq.ft) with {FLOORPLAN_DELIVERY_DAYS}-day delivery and no recurring
                charges or ongoing updates
              </li>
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
            <strong>Vastu Coverage:</strong> Auspicious entrance, kitchen, mandir, bedrooms,
            staircase &amp; cross-ventilation tailored to your plot facing.
          </div>
        </article>

        {/* Interactive Floor Map Selection & Quick Cost Estimator */}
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
            <div className="card-badge civil-badge">Configure &amp; Estimate</div>
            <h3 style={{ marginTop: 12 }}>Select Your Floor Map Options</h3>
            <p className="service-desc">
              Pick your building type, Vastu preference, and total sq.ft below—your selection
              syncs directly to the booking form.
            </p>

            <div className="form-group" style={{ marginTop: 12 }}>
              <label htmlFor="fpTabBuildingType">Building Type</label>
              <select
                id="fpTabBuildingType"
                value={buildingType}
                onChange={e => onBuildingTypeChange(e.target.value)}
              >
                {BUILDING_TYPES.map(type => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group" style={{ marginTop: 10 }}>
              <label htmlFor="fpTabVastu">Vastu Preference</label>
              <select
                id="fpTabVastu"
                value={vastuPreference}
                onChange={e => onVastuPreferenceChange(e.target.value)}
              >
                {VASTU_OPTIONS.map(opt => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group" style={{ marginTop: 10 }}>
              <label htmlFor="fpTabArea">
                Estimated Building Area (Sq.Ft @ ₹{FLOORPLAN_RATE_PER_SQFT}/sq.ft)
              </label>
              <input
                type="number"
                id="fpTabArea"
                min="100"
                step="50"
                value={plotAreaSqft}
                onChange={e => onPlotAreaSqftChange(e.target.value)}
              />
            </div>

            <div
              style={{
                marginTop: 14,
                padding: 14,
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 10
              }}
            >
              <div style={{ fontSize: '0.86rem', color: '#475569' }}>
                {safeArea.toLocaleString('en-IN')} sq.ft &times; ₹{FLOORPLAN_RATE_PER_SQFT}/sq.ft
              </div>
              <div style={{ fontSize: '1.35rem', fontWeight: 700, color: '#0d9488' }}>
                Estimated Total: {formatINR(estimatedCost)}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
            <button
              type="button"
              className="btn btn-civil btn-full select-plan-btn"
              onClick={onBookFloorPlan}
            >
              Book Vastu Floor Map ({formatINR(estimatedCost)})
            </button>
            <button
              type="button"
              className="btn btn-outline btn-full"
              onClick={onBundleWithWebsite}
            >
              Bundle with Selected Website Package
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}