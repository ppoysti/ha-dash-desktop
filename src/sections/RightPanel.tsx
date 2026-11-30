/** Right panel: the Climate / Car / Vacuum tabs and the wrench, and which view each one shows. */
import { useEffect, useState, type ReactNode } from 'react';
import { mdiCarElectric, mdiRobotVacuum, mdiThermometer, mdiWrenchOutline } from '@mdi/js';
import { Card, Dot, Icon } from '../ui';
import { Maintenance } from './Maintenance';
import { c, space } from '../tokens';
import { AcSettings, ClimateMain } from './Climate';
import { Vacuum } from './Vacuum';
import { CarMain, CarMore, DepartureSettings, PinPad } from './Car';

export type PanelTab = 'climate' | 'car' | 'vacuum' | 'maint';

/** Sub-views that can be open inside the panel; any tab change or reset closes them. */
export type SubView = null | 'ac' | 'carMore' | 'departure' | 'pin';

export interface TabDots {
  car?: string;
  vacuum?: string;
  maint?: string;
}

/**
 * Right panel: Climate / Car / Vacuum tabs + the wrench (Maintenance).
 * Re-tapping the active tab returns to Climate (re-tapping Climate closes AC settings).
 */
export function RightPanel({ resetKey, dots = {}, openMaintKey }: { resetKey: number; dots?: TabDots; openMaintKey?: number }) {
  const [tab, setTab] = useState<PanelTab>('climate');
  const [sub, setSub] = useState<SubView>(null);

  // Auto-return (resetKey changes after 2 min idle) → back to Climate with nothing open
  useEffect(() => {
    setTab('climate');
    setSub(null);
  }, [resetKey]);
  // The leak banner's More button
  useEffect(() => {
    if (openMaintKey) {
      setTab('maint');
      setSub(null);
    }
  }, [openMaintKey]);

  const pick = (t: PanelTab) => {
    setTab(tab === t ? 'climate' : t);
    setSub(null);
  };

  const tabs: { id: PanelTab; name: string; icon: string; dot?: string }[] = [
    { id: 'climate', name: 'Climate', icon: mdiThermometer },
    { id: 'car', name: 'Car', icon: mdiCarElectric, dot: dots.car },
    { id: 'vacuum', name: 'Vacuum', icon: mdiRobotVacuum, dot: dots.vacuum },
  ];

  let body: ReactNode;
  if (tab === 'climate') body = sub === 'ac' ? <AcSettings onBack={() => setSub(null)} /> : <ClimateMain onMore={() => setSub('ac')} />;
  else if (tab === 'car') {
    const back = () => setSub(null);
    body =
      sub === 'carMore' ? <CarMore onBack={back} /> : sub === 'pin' ? <PinPad onDone={back} /> : sub === 'departure' ? <DepartureSettings onBack={back} /> : <CarMain open={setSub} />;
  }
  else if (tab === 'vacuum') body = <Vacuum resetKey={resetKey} />;
  else body = <Maintenance />;

  return (
    <Card>
      <div role="tablist" style={{ display: 'flex', gap: space.gap, flex: 'none' }}>
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 4, background: c.canvas, borderRadius: 14, padding: 4 }}>
          {tabs.map((t) => {
            const active = tab === t.id;
            const fg = active ? c.text : c.icon;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={active}
                onClick={() => pick(t.id)}
                style={{ height: 40, borderRadius: 10, background: active ? c.control : 'transparent', color: fg, fontSize: 15, fontWeight: 500, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, minWidth: 0 }}
              >
                <Icon path={t.icon} color={fg} />
                <span className="ellipsis">{t.name}</span>
                {t.dot && <Dot color={t.dot} />}
              </button>
            );
          })}
        </div>
        <div style={{ background: c.canvas, borderRadius: 14, padding: 4 }}>
          <button
            role="tab"
            aria-selected={tab === 'maint'}
            aria-label="Maintenance"
            onClick={() => pick('maint')}
            style={{ position: 'relative', width: 44, height: 40, borderRadius: 10, background: tab === 'maint' ? c.control : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <Icon path={mdiWrenchOutline} color={tab === 'maint' ? c.text : c.icon} />
            {dots.maint && (
              <span style={{ position: 'absolute', top: 7, right: 7, display: 'flex' }}>
                <Dot color={dots.maint} />
              </span>
            )}
          </button>
        </div>
      </div>
      <div key={tab} className="appear" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        {body}
      </div>
    </Card>
  );
}
