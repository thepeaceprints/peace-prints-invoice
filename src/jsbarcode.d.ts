declare module 'jsbarcode' {
  interface JsBarcodeOptions {
    format?: string;
    displayValue?: boolean;
    width?: number;
    height?: number;
    margin?: number;
  }

  export default function JsBarcode(
    element: SVGElement,
    value: string,
    options?: JsBarcodeOptions
  ): SVGElement;
}
