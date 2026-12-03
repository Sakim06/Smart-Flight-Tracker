import React, { useEffect } from 'react';
import { X, Info, Globe, ShieldCheck, Layers } from 'lucide-react';

interface AboutTrackingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AboutTrackingModal: React.FC<AboutTrackingModalProps> = ({
  isOpen,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-tracking-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden animate-scaleUp"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Info className="w-4 h-4" />
            </div>
            <div>
              <h2 id="about-tracking-modal-title" className="text-base font-extrabold tracking-tight">
                About Smart Flight Tracker
              </h2>
              <p className="text-2xs text-slate-300">
                Global Aircraft Tracking &amp; Data Architecture Information
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close about dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs sm:text-sm text-slate-600 leading-relaxed">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-slate-900 text-xs uppercase tracking-wide">
              <Globe className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Demonstration Radar Data Disclosure</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              The Global Aircraft Tracking map in this demonstration environment uses{' '}
              <strong className="text-slate-900">generated aircraft data</strong> computed via
              great-circle route geometry, realistic airport coordinates, and dynamic flight
              kinematics. Aircraft positions, callsigns, and telemetry displayed on the radar do
              not originate from live ADS-B transponders or external aviation radar providers.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-slate-900 text-xs uppercase tracking-wide">
              <Layers className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Provider-Ready Architecture</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              The tracking engine is built on an isolated data-provider interface designed for
              seamless integration with verified external feeds (such as the server-side OpenSky
              Network OAuth2 proxy). Generated traffic is strictly separated from verified API
              sources, and all API credentials remain exclusively on the backend server.
            </p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <span className="inline-flex items-center gap-1.5 text-2xs font-medium text-emerald-700">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>OpenStreetMap · Leaflet · Firebase RBAC</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
