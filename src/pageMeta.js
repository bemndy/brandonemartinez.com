export const SITE_URL = 'https://brandonemartinez.com';

/**
 * Per-route <head> content, keyed by pathname.
 *
 * This is also the list of routes the app knows about — App derives its 404
 * check from these keys so a new route only has to be added in one place.
 */
// Project pages (/work/*) are built but hidden for now. Flip this to put
// them back: it restores their routes, their meta, and the links to them
// from the Selected Works list.
export const SHOW_PROJECT_PAGES = false;

const PROJECT_META = {
  '/work/gerbil': {
    title: 'Gerbil | BEM.',
    description: "Gerbil, Domer Rover's autonomous rover: its ROS2 and Nav2 stack, and its URDF layout.",
  },
  '/work/sentiment': {
    title: 'Sentiment Analysis | BEM.',
    description: "Product-review sentiment analysis with VADER and RoBERTa, with a live VADER demo.",
  },
};

export const PAGE_META = {
  '/': {
    title: 'BEM.',
    description:
      "Brandon E Martinez — CS student at Notre Dame, software lead on Domer Rover, and builder of things at the intersection of technical rigor and creative expression.",
  },
  '/misc': {
    title: 'Misc | BEM.',
    description: "Odds and ends from Brandon E Martinez. Coming soon.",
  },
  '/music': {
    title: 'Music | BEM.',
    description:
      "What Brandon E Martinez is listening to — live Spotify now-playing and recent top tracks.",
  },
  ...(SHOW_PROJECT_PAGES ? PROJECT_META : {}),
};

export const NOT_FOUND_META = {
  title: '404 | BEM.',
  description: "That page doesn't exist on brandonemartinez.com.",
};

export const KNOWN_ROUTES = Object.keys(PAGE_META);

export function metaForPath(pathname) {
  return PAGE_META[pathname] ?? NOT_FOUND_META;
}
