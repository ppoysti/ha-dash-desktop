/** Dev page only (npm run dev): mounts the card with a mock `hass`. Not part of the bundle. */
import '../card';
import { createMockHass } from './mockHass';
import type { Hass } from '../hass';

// Dev harness: ?size=1080x800 (smallest 10" target) … 1366x1024; default 1194x834 (the mockup).
const frame = document.getElementById('frame')!;
const [w, h] = (new URLSearchParams(location.search).get('size') ?? '1194x834').split('x').map(Number);
frame.style.width = `${w}px`;
void h; // height comes from the viewport, like in HA (open the page at the target size)

const card = document.createElement('ha-dash-card') as HTMLElement & { hass: Hass; setConfig(c: object): void };
// ?green=%23ff00ff → try a colour override
const green = new URLSearchParams(location.search).get('green');
// public/car.png (not committed) is used as the car picture when present
card.setConfig({ ...(green ? { colors: { green } } : {}), car_image: '/car.png', find_my_account: 'someone@example.com', weather_warnings: 'sensor.home_warning_level' });
frame.appendChild(card);

const update = (h: Hass) => {
  card.hass = h;
};
const q = new URLSearchParams(location.search);
const mock = createMockHass(update);
// ?offline=1 → simulate a lost connection
update(q.get('offline') ? ({ ...mock, states: mock.states, connected: false } as Hass) : mock);
