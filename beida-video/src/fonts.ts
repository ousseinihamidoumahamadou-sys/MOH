import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';

export const FONTS = {
  script: 'GreatVibes',
  serifItalic: 'InstrumentSerifItalic',
  display: 'Italiana',
  mono: 'JuraLight',
};

export const fontsLoaded = Promise.all([
  loadFont({family: FONTS.script, url: staticFile('fonts/great-vibes-latin-400-normal.woff2')}),
  loadFont({family: FONTS.script, url: staticFile('fonts/great-vibes-latin-ext-400-normal.woff2'), unicodeRange: 'U+0100-024F'}),
  loadFont({family: FONTS.serifItalic, url: staticFile('fonts/InstrumentSerif-Italic.ttf')}),
  loadFont({family: FONTS.display, url: staticFile('fonts/Italiana-Regular.ttf')}),
  loadFont({family: FONTS.mono, url: staticFile('fonts/Jura-Light.ttf')}),
]);
