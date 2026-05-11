/**
 * Centralized asset references for the app.
 * Local assets use require() — bundled with the app, no network needed.
 * Remote assets (user-uploaded content like photos) remain as URI strings.
 */

// Local image assets (bundled)
export const assets = {
  // Logos
  logoRectangle: require('../../assets/logo/logo_rectangle.png') as number,
  logoSquare:    require('../../assets/logo/logo_square.png')    as number,

  // Backgrounds
  backgroundLogin: require('../../assets/images/background_login.jpg') as number,

  // Dashboard menu carousel
  menu: {
    item1: require('../../assets/images/menu/item_1.jpg') as number,
    item2: require('../../assets/images/menu/item_2.jpg') as number,
    item3: require('../../assets/images/menu/item_3.jpg') as number,
    item4: require('../../assets/images/menu/item_4.jpg') as number,
  },

  // Activities gallery (class screen)
  activities: {
    pilates:    require('../../assets/images/activities/pilates.jpg')    as number,
    relaxation: require('../../assets/images/activities/relaxation.jpg') as number,
    yoga:       require('../../assets/images/activities/yoga.jpg')       as number,
  },

  // Onboarding slides
  onboarding: {
    step1: require('../../assets/images/onboarding/onboarding1.jpg') as number,
    step2: require('../../assets/images/onboarding/onboarding2.jpg') as number,
    step3: require('../../assets/images/onboarding/onboarding3.jpg') as number,
  },
} as const;
