// The "Install on your phone" page (#install): adding Sandpiece to a phone's
// Home Screen from Safari on an iPhone and from Chrome on Android.
//
// The pictures are drawn inline rather than kept as image files: the card
// content check stops any image file not listed in .card-content-allow, and
// drawn here they are Sandpiece's own sketches of where to tap, not copies of
// Apple's or Google's screens.
import type { ReactNode } from 'react';

const GLASS = '#0b141b';
const EDGE = '#3a4f60';
const SHEET = '#1c2a36';
const BAR = '#2c3d4b';
const TEXT = '#eef3f6';
const MUTED = '#a9bac6';
const ACCENT = '#7cc4f2';
const ACCENT_FILL = 'rgba(124, 196, 242, 0.2)';
const SWITCH_ON = '#4fbf7a';
const ADDRESS = 'sandpiece.pages.dev';

function Screen({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg className="install-picture" viewBox="0 0 200 240" role="img" aria-label={label}>
      <rect x="2" y="2" width="196" height="236" rx="24" fill={GLASS} stroke={EDGE} strokeWidth="2" />
      {children}
    </svg>
  );
}

/** A row or line standing for something on the screen that is not part of the step. */
function Filler({ x, y, width, height = 8 }: { x: number; y: number; width: number; height?: number }) {
  return <rect x={x} y={y} width={width} height={height} rx={height / 2} fill={BAR} />;
}

/** The mark on the thing to tap. */
function Mark({ x, y, width, height, rx }: { x: number; y: number; width: number; height: number; rx: number }) {
  return <rect x={x} y={y} width={width} height={height} rx={rx} fill={ACCENT_FILL} stroke={ACCENT} strokeWidth="2.5" />;
}

/** Sandpiece's icon, simplified from public/icons/icon.svg to its front card. */
function AppIcon({ x, y, size }: { x: number; y: number; size: number }) {
  const s = size / 512;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect width="512" height="512" rx="110" fill="#14202b" stroke={EDGE} strokeWidth="16" />
      <g transform="translate(256 262) rotate(8)">
        <rect x="-88" y="-122" width="176" height="244" rx="18" fill="#e9e2d0" />
        <path d="M-88 46 C-50 18 -18 18 14 40 S70 66 88 44 V104 A18 18 0 0 1 70 122 H-70 A18 18 0 0 1 -88 104 Z" fill="#e8b64c" />
        <text x="0" y="8" textAnchor="middle" fontFamily="Georgia, 'Times New Roman', serif" fontSize="150" fontWeight="700" fill="#14202b">
          S
        </text>
      </g>
    </g>
  );
}

function SafariMoreMenu() {
  return (
    <Screen label="Safari's address bar at the bottom of the screen, with the ••• button beside it marked, and the menu it opens with Share marked">
      <Filler x={20} y={24} width={96} height={12} />
      <Filler x={20} y={46} width={150} />
      <Filler x={20} y={60} width={124} />
      <rect x="64" y="76" width="124" height="100" rx="14" fill={SHEET} stroke={EDGE} />
      <Mark x={70} y={82} width={112} height={30} rx={9} />
      <path d="M82 92 h-3 v14 h18 v-14 h-3 M88 100 v-14 M84 90 l4 -4 l4 4" fill="none" stroke={TEXT} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <text x="106" y="102" fontSize="15" fill={TEXT}>
        Share
      </text>
      {[120, 140, 160].map((y) => (
        <g key={y}>
          <rect x="80" y={y} width="12" height="12" rx="3" fill={BAR} />
          <Filler x={100} y={y + 2} width={70} />
        </g>
      ))}
      <circle cx="28" cy="208" r="15" fill={SHEET} stroke={EDGE} />
      <path d="M31 201 l-7 7 l7 7" fill="none" stroke={MUTED} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="50" y="193" width="104" height="30" rx="15" fill={SHEET} stroke={EDGE} />
      <text x="102" y="211" fontSize="9" fill={MUTED} textAnchor="middle">
        {ADDRESS}
      </text>
      <circle cx="174" cy="208" r="15" fill={ACCENT_FILL} stroke={ACCENT} strokeWidth="2.5" />
      {[168, 174, 180].map((cx) => (
        <circle key={cx} cx={cx} cy="208" r="2" fill={TEXT} />
      ))}
    </Screen>
  );
}

function SafariShareList() {
  return (
    <Screen label="Safari's share list scrolled down, with Add to Home Screen marked">
      <rect x="10" y="30" width="180" height="200" rx="16" fill={SHEET} />
      <rect x="22" y="42" width="26" height="26" rx="6" fill={BAR} />
      <Filler x={56} y={46} width={90} />
      <Filler x={56} y={60} width={60} height={6} />
      {[38, 76, 114, 152].map((cx) => (
        <circle key={cx} cx={cx} cy="100" r="13" fill={BAR} />
      ))}
      {[128, 188].map((y) => (
        <g key={y}>
          <rect x="30" y={y + 8} width="12" height="12" rx="3" fill={BAR} />
          <Filler x={50} y={y + 10} width={90} />
        </g>
      ))}
      <Mark x={20} y={158} width={160} height={28} rx={8} />
      <rect x="29" y="165.5" width="13" height="13" rx="3" fill="none" stroke={TEXT} strokeWidth="1.5" />
      <path d="M35.5 168.5 v7 M32 172 h7" stroke={TEXT} strokeWidth="1.5" strokeLinecap="round" />
      <text x="50" y="177" fontSize="13" fill={TEXT}>
        Add to Home Screen
      </text>
    </Screen>
  );
}

function SafariAddScreen() {
  return (
    <Screen label="The Add to Home Screen screen with Sandpiece's icon and name, Open as Web App switched on, and the Add button marked">
      <text x="22" y="44" fontSize="13" fill={MUTED}>
        Cancel
      </text>
      <Mark x={146} y={26} width={42} height={26} rx={13} />
      <text x="167" y="44" fontSize="14" fontWeight="600" fill={TEXT} textAnchor="middle">
        Add
      </text>
      <rect x="14" y="66" width="172" height="64" rx="12" fill={SHEET} />
      <AppIcon x={24} y={76} size={44} />
      <text x="78" y="95" fontSize="14" fill={TEXT}>
        Sandpiece
      </text>
      <text x="78" y="112" fontSize="9" fill={MUTED}>
        {ADDRESS}
      </text>
      <rect x="14" y="144" width="172" height="44" rx="12" fill={SHEET} stroke={ACCENT} strokeWidth="2.5" />
      <text x="26" y="171" fontSize="13" fill={TEXT}>
        Open as Web App
      </text>
      <rect x="138" y="154" width="40" height="24" rx="12" fill={SWITCH_ON} />
      <circle cx="166" cy="166" r="10" fill="#ffffff" />
      <Filler x={26} y={204} width={120} height={6} />
    </Screen>
  );
}

function ChromeToolbar() {
  return (
    <Screen label="Chrome's address bar at the top of the screen, with the ⋮ menu button beside it marked">
      <rect x="14" y="27" width="110" height="30" rx="15" fill={SHEET} stroke={EDGE} />
      <text x="69" y="45" fontSize="9" fill={MUTED} textAnchor="middle">
        {ADDRESS}
      </text>
      <rect x="134" y="32" width="20" height="20" rx="4" fill="none" stroke={MUTED} strokeWidth="1.6" />
      <text x="144" y="46" fontSize="11" fill={MUTED} textAnchor="middle">
        1
      </text>
      <circle cx="173" cy="42" r="14" fill={ACCENT_FILL} stroke={ACCENT} strokeWidth="2.5" />
      {[35, 42, 49].map((cy) => (
        <circle key={cy} cx="173" cy={cy} r="2" fill={TEXT} />
      ))}
      <Filler x={20} y={84} width={96} height={12} />
      <Filler x={20} y={108} width={150} />
      <Filler x={20} y={122} width={130} />
      <Filler x={20} y={136} width={142} />
      <rect x="20" y="158" width="160" height="60" rx="10" fill={SHEET} />
    </Screen>
  );
}

function ChromeMenu() {
  return (
    <Screen label="Chrome's menu open below the ⋮ button, with Add to home screen marked">
      <rect x="14" y="27" width="110" height="30" rx="15" fill={SHEET} stroke={EDGE} />
      <rect x="44" y="14" width="148" height="212" rx="12" fill={SHEET} stroke={EDGE} />
      {[62, 90, 118, 146, 174].map((cx) => (
        <circle key={cx} cx={cx} cy="36" r="7" fill={BAR} />
      ))}
      {[
        { y: 62, width: 80 },
        { y: 86, width: 96 },
        { y: 110, width: 72 },
        { y: 182, width: 88 },
        { y: 206, width: 64 },
      ].map(({ y, width }) => (
        <Filler key={y} x={58} y={y} width={width} />
      ))}
      <Mark x={50} y={134} width={136} height={30} rx={8} />
      <text x="60" y="154" fontSize="12.5" fill={TEXT}>
        Add to home screen
      </text>
    </Screen>
  );
}

function ChromeInstallDialog() {
  return (
    <Screen label="Chrome's Install app box with Sandpiece's icon and name, and the Install button marked">
      <Filler x={20} y={24} width={96} height={12} />
      <Filler x={20} y={46} width={150} />
      <Filler x={20} y={206} width={130} />
      <rect x="2" y="2" width="196" height="236" rx="24" fill="rgba(0, 0, 0, 0.45)" />
      <rect x="16" y="56" width="168" height="134" rx="18" fill={SHEET} stroke={EDGE} />
      <text x="32" y="84" fontSize="15" fontWeight="600" fill={TEXT}>
        Install app
      </text>
      <AppIcon x={32} y={98} size={36} />
      <text x="78" y="113" fontSize="13" fill={TEXT}>
        Sandpiece
      </text>
      <text x="78" y="128" fontSize="9" fill={MUTED}>
        {ADDRESS}
      </text>
      <text x="90" y="169" fontSize="13" fill={MUTED} textAnchor="middle">
        Cancel
      </text>
      <Mark x={116} y={150} width={60} height={28} rx={14} />
      <text x="146" y="169" fontSize="13" fontWeight="600" fill={TEXT} textAnchor="middle">
        Install
      </text>
    </Screen>
  );
}

export function InstallGuide() {
  return (
    <main className="shell install-guide">
      <h1>Install on your phone</h1>
      <p className="lead">
        Add Sandpiece to your Home Screen, then open it from its icon: it opens full screen, like an app. Hold the phone
        sideways to play.
      </p>

      <section aria-labelledby="install-iphone">
        <h2 id="install-iphone">iPhone, in Safari</h2>
        <p>Open Sandpiece in Safari, then:</p>
        {/* Safari stops reading a list as a list to VoiceOver once its markers are
            hidden, as the numbered steps' are; role="list" keeps it one. */}
        <ol className="install-steps" role="list">
          <li>
            <SafariMoreMenu />
            <p>
              Tap <b>•••</b> beside the address bar, then tap <b>Share</b>.
            </p>
          </li>
          <li>
            <SafariShareList />
            <p>
              Scroll down the list and tap <b>Add to Home Screen</b>.
            </p>
          </li>
          <li>
            <SafariAddScreen />
            <p>
              Leave <b>Open as Web App</b> on, then tap <b>Add</b>.
            </p>
          </li>
        </ol>
        <p className="muted">If your Safari has a Share button in its toolbar, tap that instead of •••.</p>
      </section>

      <section aria-labelledby="install-android">
        <h2 id="install-android">Android, in Chrome</h2>
        <p>Open Sandpiece in Chrome, then:</p>
        <ol className="install-steps" role="list">
          <li>
            <ChromeToolbar />
            <p>
              Tap <b>⋮</b> beside the address bar.
            </p>
          </li>
          <li>
            <ChromeMenu />
            <p>
              Tap <b>Add to home screen</b>.
            </p>
          </li>
          <li>
            <ChromeInstallDialog />
            <p>
              Tap <b>Install</b>.
            </p>
          </li>
        </ol>
      </section>

      <section aria-labelledby="install-password">
        <h2 id="install-password">The password</h2>
        <p>
          On an iPhone, the Home Screen app keeps its own sign-in apart from Safari, so it asks for the password once, the
          first time you open it. After that it stays signed in.
        </p>
        <p>On Android, the app shares Chrome's sign-in, so it opens already signed in.</p>
      </section>
    </main>
  );
}
