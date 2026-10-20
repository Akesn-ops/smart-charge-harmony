import { Link } from '@tanstack/react-router';
import { Zap, Search, MapPin, Navigation } from 'lucide-react';
import { WaslaMark } from '@/components/brand/WaslaMark';
import { Button } from '@/components/ui/button';
import type { OpeningCopy } from './copy';

type Example = { price_per_kwh: number; power_kw: number };
export function PhonePreview({ copy, examples }: { copy: OpeningCopy; examples: Example[] }) {
  const first = examples[0];
  return <div className="opening-phone-scene" role="img" aria-label={copy.preview}>
    <div className="opening-phone">
      <div className="opening-phone-camera" />
      <div className="opening-phone-top"><span className="opening-mini-mark"><WaslaMark size={16} /></span><strong>{copy.nearby}</strong><span className="opening-avatar"><Navigation size={14} /></span></div>
      <div className="opening-phone-search"><Search size={14} />{copy.search}</div>
      <div className="opening-map">
        <svg viewBox="0 0 320 390" preserveAspectRatio="none" aria-hidden="true"><path className="opening-map-park" d="M0 0H120L150 95 95 160 0 143Z M270 230 320 210V390H225L210 320Z"/><path className="opening-map-water" d="M275 0C240 80 295 125 254 195S277 320 252 390H320V0Z"/><g className="opening-map-road"><path d="M-20 80 340 260M-20 235 320 65M70-10 115 410M205-10 172 410M0 325 320 345"/></g><g className="opening-map-road-center"><path d="M-20 80 340 260M-20 235 320 65M70-10 115 410M205-10 172 410M0 325 320 345"/></g><path className="opening-map-route" d="M110 290 105 185 182 145 187 80"/></svg>
        {[0, 1, 2].map(i => { const example = examples.length ? examples[i % examples.length] : undefined; return <div key={i} className={`opening-preview-pin opening-preview-pin-${i}`} dir="ltr"><span className={`opening-dot ${i === 1 ? 'opening-dot-generator' : 'opening-dot-mains'}`} />{example ? Number(example.price_per_kwh).toFixed(2) : '—'}</div>; })}
        <div className="opening-map-location"><Navigation size={13} /></div>
      </div>
      <div className="opening-phone-card"><div className="opening-charger-art"><Zap size={28} /><span /></div><div className="opening-card-info"><strong>{copy.charger}</strong><span><span className="opening-dot opening-dot-mains" />{copy.power}</span><small dir="ltr">{first ? `${first.power_kw} kW` : '— kW'}</small></div><div className="opening-card-bottom"><div><strong dir="ltr">{first ? Number(first.price_per_kwh).toFixed(2) : '—'}</strong><small>{copy.perKwh}</small></div><Button asChild className="opening-button opening-button-dark"><Link to="/auth">{copy.book}</Link></Button></div></div>
      <div className="opening-phone-home" />
    </div>
    <span className="opening-floating-bolt" aria-hidden="true"><Zap /></span>
    <span className="opening-floating-pin" aria-hidden="true"><MapPin /></span>
  </div>;
}
