// Bundle the demo's format list with the same reader as the camera.
export { default } from '../lib/index';
export {
  READABLE_BARCODE_FORMATS,
  MATRIX_BARCODE_FORMATS,
  LINEAR_BARCODE_FORMATS,
  formatToLabel,
} from 'zxing-wasm/reader';
