// The studio's chrome, on every page: the sound switch in the header (sound.js).
import { sound } from './sound.js';

try { sound(); } catch (e) { console.warn('studio: sound', e); }
