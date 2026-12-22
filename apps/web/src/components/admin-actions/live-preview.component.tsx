import type { ReactNode } from 'react';
import { HEX_COLOR } from '../../utils/theme-config';
import { ADMIN_CARD } from './admin-styles';

interface LivePreviewComponentProps {
  /** The logo as the apps would show it: the saved one, or one being uploaded. */
  logoUrl: string;
  /** `#RRGGBB`: the colour being edited, or the saved one. */
  primaryColor: string;
  secondaryColor: string;
}

/** The colour at `alpha` (two hex digits), for the light tints the design uses. */
function tint(color: string, alpha: string): string {
  return HEX_COLOR.test(color) ? `${color}${alpha}` : color;
}

function Icon({ children, size = 14 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

/** The bell's strokes: the top bar's notifications, the alert card, the Alerts tab. */
const BELL = (
  <>
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
  </>
);

const PATIENTS = [
  { id: 'ID-987653', bed: '12', due: '08' },
  { id: 'ID-987654', bed: '33', due: '26' },
];

/**
 * The health worker app's home screen, as the design draws it, in the
 * colours and logo being edited: the primary colour on the main actions
 * (Add patients, the + button), the secondary on icons, links, badges and
 * the selected tab. Not interactive: it only shows the branding.
 */
export function LivePreviewComponent({
  logoUrl,
  primaryColor,
  secondaryColor,
}: LivePreviewComponentProps) {
  return (
    <section className={`${ADMIN_CARD} p-5`}>
      <header className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-bold text-[#1B163A]">Live Preview</h2>
        <span className="flex items-center gap-1 rounded-full bg-[#E6F6EF] px-2.5 py-0.5 text-xs font-semibold text-[#007850]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#007850]" />
          Live
        </span>
      </header>

      <div className="flex justify-center rounded-xl bg-[#F9F6FF] px-4 py-6">
        <div
          role="img"
          aria-label="Live preview of the app's home screen"
          data-testid="live-preview-phone"
          className="flex h-[600px] w-[300px] flex-col overflow-hidden rounded-[28px] border-2 border-[#52525B] bg-white"
        >
          {/* Status bar */}
          <div className="flex justify-end gap-1.5 px-5 pt-2 text-[9px] text-[#757889]">
            <span>▾</span>
            <span>◢</span>
            <span>12:30</span>
          </div>

          <div className="flex flex-1 flex-col gap-3 overflow-hidden px-4 pt-3">
            {/* Top bar */}
            <div className="flex items-center gap-2 text-[#18171B]">
              <Icon size={16}>
                <path d="M4 6h16M4 12h16M4 18h16" />
              </Icon>
              {logoUrl && (
                <img
                  src={logoUrl}
                  alt=""
                  data-testid="live-preview-logo"
                  className="h-5 max-w-[72px] object-contain"
                />
              )}
              <div className="min-w-0 flex-1 text-[7px] leading-tight text-[#757889]">
                <p className="truncate">Last refreshed</p>
                <p className="truncate">22 Dec 2026, 05:01 PM</p>
              </div>
              <span className="text-[#00A86B]">
                <Icon size={15}>
                  <path d="M21 12a9 9 0 0 1-15.5 6.2M3 12a9 9 0 0 1 15.5-6.2" />
                  <path d="M21 4v5h-5M3 20v-5h5" />
                </Icon>
              </span>
              <span className="relative">
                <Icon size={15}>{BELL}</Icon>
                <span className="absolute -top-0.5 right-0 h-1.5 w-1.5 rounded-full bg-[#E0115F]" />
              </span>
            </div>

            <p className="text-base font-bold text-[#18171B]">
              Good afternoon, Payal
            </p>

            <div className="flex h-9 items-center gap-2 rounded-lg border border-[#EFE8FF] bg-[#FBF9FF] px-3">
              <span style={{ color: secondaryColor }}>
                <Icon size={13}>
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </Icon>
              </span>
              <span className="truncate text-[9px] text-[#A3A3B5]">
                Search patient by name or patient ID
              </span>
            </div>

            {/* Counts */}
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { label: 'Patients in care', count: 38, bg: '#F1ECFF' },
                { label: 'Outcome pending', count: 24, bg: '#FFF3EA' },
                { label: 'Completed visits', count: 19, bg: '#EAF7F1' },
              ].map(tile => (
                <div
                  key={tile.label}
                  className="flex flex-col gap-1 rounded-lg p-2"
                  style={{ backgroundColor: tile.bg }}
                >
                  <span
                    className="flex h-5 w-5 items-center justify-center rounded-full bg-white"
                    style={{ color: secondaryColor }}
                  >
                    <Icon size={11}>
                      <circle cx="12" cy="8" r="4" />
                      <path d="M5 21a7 7 0 0 1 14 0" />
                    </Icon>
                  </span>
                  <span className="truncate text-[7px] text-[#757889]">
                    {tile.label}
                  </span>
                  <span className="text-[10px] font-bold text-[#18171B]">
                    {tile.count}
                  </span>
                </div>
              ))}
            </div>

            <div
              data-testid="live-preview-primary"
              className="flex h-12 shrink-0 items-center gap-3 rounded-lg px-3 text-white"
              style={{ backgroundColor: primaryColor }}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15">
                <Icon size={14}>
                  <circle cx="9" cy="8" r="4" />
                  <path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6" />
                </Icon>
              </span>
              <span className="flex-1 text-sm font-semibold">Add patients</span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/20">
                <Icon size={13}>
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </Icon>
              </span>
            </div>

            <div className="flex items-center gap-3 rounded-lg bg-[#FFEFF3] p-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#E0115F]">
                <Icon size={13}>{BELL}</Icon>
              </span>
              <div className="text-[#E0115F]">
                <p className="text-[11px] font-semibold">
                  5 Observations due now
                </p>
                <p className="text-[8px] text-[#757889]">3 Patients</p>
                <p className="text-[8px] font-semibold">View alerts ›</p>
              </div>
            </div>

            <div className="flex items-center justify-between text-[8px]">
              <span className="text-[#757889]">PATIENTS (in care)</span>
              <span
                data-testid="live-preview-secondary"
                className="font-bold"
                style={{ color: secondaryColor }}
              >
                View all ›
              </span>
            </div>

            {PATIENTS.map(patient => (
              <div
                key={patient.id}
                className="flex items-center gap-2 rounded-lg border border-[#F1F1F4] p-2"
              >
                <span
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[7px] font-bold"
                  style={{
                    backgroundColor: tint(secondaryColor, '1A'),
                    color: secondaryColor,
                  }}
                >
                  PJ
                </span>
                <div className="min-w-0 flex-1 text-[7px] leading-tight text-[#757889]">
                  <p className="text-[9px] font-bold text-[#18171B]">
                    Priya Jadhav
                  </p>
                  <p>{patient.id} · Age: 26</p>
                  <p>Bed No: {patient.bed}</p>
                </div>
                <div className="flex flex-col items-end gap-0.5">
                  <span className="text-[7px] font-semibold text-[#18171B]">
                    Observation due
                  </span>
                  <span
                    className="rounded px-1 text-[6px] font-bold"
                    style={{
                      backgroundColor: tint(secondaryColor, '1A'),
                      color: secondaryColor,
                    }}
                  >
                    DUE NOW
                  </span>
                </div>
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[#E0115F] text-[7px] font-bold text-[#E0115F]">
                  {patient.due}
                </span>
              </div>
            ))}
          </div>

          {/* Tab bar */}
          <div className="flex items-end justify-around border-t border-[#F1F1F4] px-2 pt-1 pb-2 text-[7px] text-[#A3A3B5]">
            <span
              className="flex flex-col items-center gap-0.5 border-b-2 pb-0.5"
              style={{ color: secondaryColor, borderColor: secondaryColor }}
            >
              <Icon size={15}>
                <path d="M3 10.5 12 3l9 7.5V21H3z" />
              </Icon>
              Home
            </span>
            <span className="flex flex-col items-center gap-0.5">
              <Icon size={15}>
                <circle cx="9" cy="8" r="3" />
                <circle cx="17" cy="9" r="2.5" />
                <path d="M3 20a6 6 0 0 1 12 0M15 15a5 5 0 0 1 6 5" />
              </Icon>
              Patients
            </span>
            <span
              className="-mt-5 flex h-10 w-10 items-center justify-center rounded-full text-white"
              style={{ backgroundColor: primaryColor }}
            >
              <Icon size={16}>
                <path d="M12 5v14M5 12h14" />
              </Icon>
            </span>
            <span className="flex flex-col items-center gap-0.5">
              <Icon size={15}>{BELL}</Icon>
              Alerts
            </span>
            <span className="flex flex-col items-center gap-0.5">
              <Icon size={15}>
                <circle cx="12" cy="12" r="9" />
                <circle cx="12" cy="10" r="3" />
                <path d="M7 18.5a6 6 0 0 1 10 0" />
              </Icon>
              Profile
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
