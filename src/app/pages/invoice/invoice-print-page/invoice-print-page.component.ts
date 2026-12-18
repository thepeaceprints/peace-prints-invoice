import { CommonModule } from '@angular/common';
import { AfterViewChecked, Component, ElementRef, Input, ViewChild } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import JsBarcode from 'jsbarcode';
import { BarcodeFormat, QRCodeWriter } from '@zxing/library';
import { InvoiceWorkspaceApi } from '../invoice.models';
import { QuotationPageComponent } from '../quotation-page/quotation-page.component';

@Component({
  selector: 'app-invoice-print-page',
  standalone: true,
  imports: [CommonModule, IonicModule, QuotationPageComponent],
  templateUrl: './invoice-print-page.component.html'
})
export class InvoicePrintPageComponent implements AfterViewChecked {
  @Input({ required: true }) workspace!: InvoiceWorkspaceApi;

  @ViewChild('invoicePaper') private invoicePaperRef?: ElementRef<HTMLElement>;
  @ViewChild('policyPaper') private policyPaperRef?: ElementRef<HTMLElement>;
  private labelBarcodeElement?: SVGSVGElement;
  private labelLocationQrElement?: SVGSVGElement;
  private invoiceBarcodeElement?: SVGSVGElement;
  private orderBarcodeElement?: SVGSVGElement;
  private lastLabelBarcodeValue = '';
  private lastLocationQrValue = '';
  private lastInvoiceBarcodeValue = '';

  @ViewChild('labelLocationQr') set labelLocationQrElementRef(ref: ElementRef<SVGSVGElement> | undefined) {
    this.labelLocationQrElement = ref?.nativeElement;
    this.lastLocationQrValue = '';
    this.refreshBarcodes();
  }

  @ViewChild('invoiceBarcode') set invoiceBarcodeElementRef(ref: ElementRef<SVGSVGElement> | undefined) {
    this.invoiceBarcodeElement = ref?.nativeElement;
    this.lastInvoiceBarcodeValue = '';
    this.refreshBarcodes();
  }

  @ViewChild('labelBarcode') set labelBarcodeElementRef(ref: ElementRef<SVGSVGElement> | undefined) {
    this.labelBarcodeElement = ref?.nativeElement;
    this.lastLabelBarcodeValue = '';
    this.refreshBarcodes();
  }

  @ViewChild('orderBarcode') set orderBarcodeElementRef(ref: ElementRef<SVGSVGElement> | undefined) {
    this.orderBarcodeElement = ref?.nativeElement;
    this.refreshBarcodes();
  }

  ngAfterViewChecked(): void {
    if (this.workspace) {
      this.workspace.invoicePaper = this.invoicePaperRef;
      this.workspace.policyPaper = this.policyPaperRef;
      this.refreshBarcodes();
    }
  }

  private refreshBarcodes(): void {
    if (!this.workspace) {
      return;
    }
    const barcodeValue = this.workspace.invoiceForm.controls.awbNumber.value ||
      this.workspace.invoiceForm.controls.orderNumber.value;
    if (!barcodeValue) return;

    const labelOrderNumber = this.workspace.invoiceForm.controls.orderNumber.value;
    if (this.labelBarcodeElement && labelOrderNumber && labelOrderNumber !== this.lastLabelBarcodeValue) {
      this.renderBarcode(this.labelBarcodeElement, labelOrderNumber);
      this.lastLabelBarcodeValue = labelOrderNumber;
    }
    const invoiceOrderNumber = this.workspace.invoiceForm.controls.orderNumber.value;
    if (this.invoiceBarcodeElement && invoiceOrderNumber !== this.lastInvoiceBarcodeValue) {
      this.renderBarcode(this.invoiceBarcodeElement, invoiceOrderNumber);
      this.lastInvoiceBarcodeValue = invoiceOrderNumber;
    }
    if (this.orderBarcodeElement && this.workspace.invoiceForm.controls.orderNumber.value) {
      this.renderBarcode(this.orderBarcodeElement, this.workspace.invoiceForm.controls.orderNumber.value, 10);
    }

    const locationQrValue = 'https://maps.app.goo.gl/2zHM7JYhn4RPkNmg9';
    if (this.labelLocationQrElement && locationQrValue !== this.lastLocationQrValue) {
      this.renderLocationQr(this.labelLocationQrElement, locationQrValue);
      this.lastLocationQrValue = locationQrValue;
    }
  }

  private renderLocationQr(element: SVGSVGElement, value: string): void {
    const matrix = new QRCodeWriter().encode(value, BarcodeFormat.QR_CODE, 128, 128, new Map());
    const path: string[] = [];
    for (let y = 0; y < matrix.getHeight(); y += 1) {
      for (let x = 0; x < matrix.getWidth(); x += 1) {
        if (matrix.get(x, y)) path.push(`M${x} ${y}h1v1h-1z`);
      }
    }
    element.setAttribute('viewBox', `0 0 ${matrix.getWidth()} ${matrix.getHeight()}`);
    element.replaceChildren();
    const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    shape.setAttribute('fill', '#000');
    shape.setAttribute('d', path.join(''));
    element.appendChild(shape);
  }

  private renderBarcode(element: SVGSVGElement, value: string, margin = 0): void {
    JsBarcode(element, value, {
      format: 'CODE128',
      displayValue: false,
      width: 1.5,
      height: 52,
      margin
    });
  }
}
