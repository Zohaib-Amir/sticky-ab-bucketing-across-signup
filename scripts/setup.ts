// Imported before anything loads React. Gives the simulation a browser-like DOM outside
// Vitest, and selects React's production build, which is much faster for 20,000
// simulated visits. The tests run the same code on the development build.
import { GlobalRegistrator } from '@happy-dom/global-registrator';

process.env.NODE_ENV ??= 'production';
GlobalRegistrator.register();
