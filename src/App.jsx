import React, { Component, useEffect } from 'react';
import './style.css';
import Home from './Home';
import Website from './Website';
import FloorPlan from './FloorPlan';

// Catches unexpected runtime errors so the app shows a clean recovery screen
class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Application render error:', error, info);
  }

  handleReload = () => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            background: '#f8fafc',
            fontFamily: 'system-ui, -apple-system, sans-serif'
          }}
        >
          <div
            style={{
              maxWidth: 460,
              width: '100%',
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: 12,
              padding: 28,
              textAlign: 'center'
            }}
          >
            <h2 style={{ margin: '0 0 10px', color: '#0f172a' }}>
              Something went wrong
            </h2>
            <p style={{ margin: '0 0 20px', color: '#475569', fontSize: '0.95rem' }}>
              Please reload the page to continue, or reach Let&rsquo;s Develop directly on
              WhatsApp (+91 77658 95851) or Call (+91 93993 75483).
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={this.handleReload}
              >
                Reload Page
              </button>
              <a
                href="https://wa.me/917765895851?text=Hi%20Let's%20Develop,%20I%20need%20help%20with%20a%20booking."
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline"
              >
                WhatsApp Support
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default function App() {
  // Set browser title & </> SVG favicon at root level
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

  return (
    <AppErrorBoundary>
      <Home
        renderWebsite={({
          selectedTier,
          onHighlightTier,
          onSelectPlan,
          formatINR
        }) => (
          <Website
            selectedTier={selectedTier}
            onHighlightTier={onHighlightTier}
            onSelectPlan={onSelectPlan}
            formatINR={formatINR}
          />
        )}
        renderFloorPlan={({
          buildingType,
          onBuildingTypeChange,
          vastuPreference,
          onVastuPreferenceChange,
          plotAreaSqft,
          onPlotAreaSqftChange,
          onBookFloorPlan,
          onBundleWithWebsite,
          formatINR
        }) => (
          <FloorPlan
            buildingType={buildingType}
            onBuildingTypeChange={onBuildingTypeChange}
            vastuPreference={vastuPreference}
            onVastuPreferenceChange={onVastuPreferenceChange}
            plotAreaSqft={plotAreaSqft}
            onPlotAreaSqftChange={onPlotAreaSqftChange}
            onBookFloorPlan={onBookFloorPlan}
            onBundleWithWebsite={onBundleWithWebsite}
            formatINR={formatINR}
          />
        )}
      />
    </AppErrorBoundary>
  );
}
/*
git add .
git commit -m "Add 4 website pricing tiers (10k to 40k)"
git push
*/