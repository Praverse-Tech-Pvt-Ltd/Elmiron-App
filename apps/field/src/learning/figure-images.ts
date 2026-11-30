import type { ImageSourcePropType } from 'react-native';
import type { FigureKey } from './figure-keys';

/**
 * The bundled pictures, by figure name. Kept apart from `figure-keys.ts` because `require` of an image
 * cannot load under the logic tests' node runner. The PNGs are crops of the illustrations in
 * `assets/figures/source/`, made by `node apps/field/scripts/crop-figures.mjs`.
 */
export const FIGURE_SOURCES: Readonly<Record<FigureKey, ImageSourcePropType>> = {
  /* eslint-disable @typescript-eslint/no-require-imports -- the bundler's way of naming an image */
  'body-anatomy': require('../../assets/figures/body-anatomy.png') as ImageSourcePropType,
  'urinary-system': require('../../assets/figures/urinary-system.png') as ImageSourcePropType,
  'bladder-wall-layers':
    require('../../assets/figures/bladder-wall-layers.png') as ImageSourcePropType,
  /* eslint-enable @typescript-eslint/no-require-imports */
};
