'use client';
export default function CookieSettingsButton() { return <button type="button" className="cookie-settings-link" onClick={() => window.dispatchEvent(new Event('breezeblock:cookie-settings'))}>Cookie settings</button>; }
