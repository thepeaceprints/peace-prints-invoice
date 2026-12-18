import { ElementRef, EventEmitter, WritableSignal } from '@angular/core';
import { AbstractControl, FormArray, FormControl, FormGroup } from '@angular/forms';
import { WorkspaceSection } from '../../layout/sidebar/sidebar.component';

export interface BusinessDetails {
  name: string;
  addressLines: string[];
  phone: string;
  email: string;
  udyamRegistrationNumber: string;
  invoiceDisplayName: string;
  invoiceTagline: string;
  invoiceAddressLines: string[];
  stateCode: string;
  gstin: string;
  udyamLabel: string;
  stateCodeLabel: string;
  gstinLabel: string;
  phoneLabel: string;
  emailLabel: string;
  soldByLabel: string;
}

export interface OptionItem {
  label: string;
  code: string;
}

export interface ProductTotals {
  discountAmount: number;
  discountPercent: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
}

export interface InvoiceTotals {
  grossAmount: number;
  discountAmount: number;
  discountPercent: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  netTotal: number;
  advancePayment: number;
  balancePayment: number;
}

export type PaymentMethod = 'POSTPAID' | 'PREPAID' | 'PARTIAL PREPAYMENT' | 'COD' | 'CASH' | 'UPI';
export type PrintablePage = 'invoice' | 'policy' | 'label' | 'barcode';
export type GarmentSource = 'peace-prints' | 'customer';

export interface ProductValue {
  productType: string;
  color: string;
  size: string;
  garmentSource?: GarmentSource;
  quantity: number;
  unitPrice: number;
  discount: number;
  gstPercent: number;
  imageDataUrl?: string;
  imageBackDataUrl?: string;
}

export interface InvoiceSnapshot {
  customerName: string;
  mobileNumber: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  invoiceNumber: string;
  invoiceDate: string;
  orderNumber: string;
  orderDate: string;
  channel: string;
  paymentMethod: PaymentMethod;
  awbNumber: string;
  advancePayment: number;
  products: ProductValue[];
}

export interface OrderRecord {
  id: string;
  createdAt: Date;
  status: 'pending' | 'invoice-ready' | 'completed';
  data: InvoiceSnapshot;
  totals: InvoiceTotals;
  itemCount: number;
}

export interface QuotationRecord {
  id: string;
  createdAt: Date;
  data: InvoiceSnapshot;
  totals: InvoiceTotals;
  itemCount: number;
}

export interface InventoryItem {
  id: string;
  productCode: string;
  sku?: string;
  name: string;
  category: string;
  color: string;
  size: string;
  quantity: number;
  lowStockAt: number;
  updatedAt: string;
}

export type DraftType = 'newOrder' | 'quotation' | 'invoice';

export interface WorkspaceDraft {
  id: string;
  type: DraftType;
  data: InvoiceSnapshot;
  updatedAt: string;
}

export type ProductForm = FormGroup<{
  productType: FormControl<string>;
  color: FormControl<string>;
  size: FormControl<string>;
  garmentSource: FormControl<GarmentSource>;
  quantity: FormControl<number>;
  unitPrice: FormControl<number>;
  discount: FormControl<number>;
  gstPercent: FormControl<number>;
  imageDataUrl: FormControl<string>;
  imageBackDataUrl: FormControl<string>;
}>;

export type InvoiceForm = FormGroup<{
  customerName: FormControl<string>;
  mobileNumber: FormControl<string>;
  address: FormControl<string>;
  city: FormControl<string>;
  state: FormControl<string>;
  pincode: FormControl<string>;
  invoiceNumber: FormControl<string>;
  invoiceDate: FormControl<string>;
  orderNumber: FormControl<string>;
  orderDate: FormControl<string>;
  channel: FormControl<string>;
  paymentMethod: FormControl<PaymentMethod>;
  awbNumber: FormControl<string>;
  advancePayment: FormControl<number>;
  products: FormArray<ProductForm>;
}>;

export interface StoredOrder extends Omit<OrderRecord, 'createdAt'> {
  createdAt: string;
}

export interface StoredQuotation extends Omit<QuotationRecord, 'createdAt'> {
  createdAt: string;
}

export interface InvoiceWorkspaceApi {
  previewChange: EventEmitter<boolean>;
  invoicePaper?: ElementRef<HTMLElement>;
  policyPaper?: ElementRef<HTMLElement>;
  quotationPaper?: ElementRef<HTMLElement>;
  generated: WritableSignal<boolean>;
  quotationGenerated: WritableSignal<boolean>;
  signatureImage: string;
  isExporting: WritableSignal<boolean>;
  printTakenAt: WritableSignal<Date>;
  sidebarCollapsed: WritableSignal<boolean>;
  activeSection: WritableSignal<WorkspaceSection>;
  pendingOrders: WritableSignal<OrderRecord[]>;
  completedOrders: WritableSignal<OrderRecord[]>;
  savedQuotations: WritableSignal<QuotationRecord[]>;
  reviewOrder: WritableSignal<OrderRecord | null>;
  invoiceListPageIndex: WritableSignal<number>;
  quotationListPageIndex: WritableSignal<number>;
  logoPath: string;
  states: string[];
  business: BusinessDetails;
  customerArea(): string;
  customerCity(): string;
  productTypes: OptionItem[];
  colors: OptionItem[];
  sizes: string[];
  garmentSources: { label: string; value: GarmentSource }[];
  paymentMethods: PaymentMethod[];
  quotationPaymentMethods: PaymentMethod[];
  invoiceForm: InvoiceForm;
  products: FormArray<ProductForm>;
  addProduct(): void;
  startProductCamera(index: number, side?: 'front' | 'back'): Promise<void>;
  takeProductPhoto(): void;
  cancelProductCamera(): void;
  clearProductImages(index: number): void;
  removeProductImage(index: number, side: 'front' | 'back'): void;
  productCameraActive(): boolean;
  firstProductImage(): string;
  firstProductBackImage(): string;
  removeProduct(index: number): void;
  completePendingOrder(order: OrderRecord): void;
  generateInvoice(): void;
  openInvoice(order: OrderRecord): void;
  editSavedInvoice(order: OrderRecord): void;
  downloadSavedInvoice(order: OrderRecord): Promise<void>;
  generateQuotation(): void;
  openQuotation(quotation: QuotationRecord): void;
  editSavedQuotation(quotation: QuotationRecord): void;
  downloadSavedQuotation(quotation: QuotationRecord): Promise<void>;
  editInvoice(): void;
  editQuotation(): void;
  startNewOrder(): void;
  downloadPdf(): Promise<void>;
  downloadQuotationPdf(): Promise<void>;
  printPage(page: PrintablePage): void;
  printQuotation(): void;
  productCode(row: ProductForm): string;
  productDisplayName(row: ProductForm): string;
  invoiceProductDisplayName(row: ProductForm): string;
  rowTotals(row: ProductForm): ProductTotals;
  invoiceTotals(): InvoiceTotals;
  totalQuantity(): number;
  amountInWords(amount?: number): string;
  dashboardStats(): {
    totalOrders: number;
    completedOrders: number;
    pendingOrders: number;
    codOrders: number;
    postpaidOrders: number;
    totalItems: number;
    quotations: number;
  };
  salesTotal(): number;
  pendingTotal(): number;
  isInvalid(control: AbstractControl): boolean;
  formatDate(value: string): string;
  formatPrintDateTime(): string;
  trackByIndex(index: number): number;
}
