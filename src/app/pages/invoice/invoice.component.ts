import { CommonModule, DatePipe } from '@angular/common';
import { Component, DestroyRef, ElementRef, EventEmitter, Input, OnDestroy, OnInit, Output, ViewChild, ViewEncapsulation, effect, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { AlertController, IonicModule, ToastController } from '@ionic/angular';
import { Capacitor } from '@capacitor/core';
import { Camera } from '@capacitor/camera';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { addIcons } from 'ionicons';
import {
  addOutline,
  arrowBackOutline,
  cameraOutline,
  cubeOutline,
  createOutline,
  downloadOutline,
  documentTextOutline,
  logoInstagram,
  printOutline,
  searchOutline,
  trashOutline
} from 'ionicons/icons';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SidebarComponent, WorkspaceRole, WorkspaceSection } from '../../layout/sidebar/sidebar.component';
import { DashboardPageComponent } from './dashboard-page/dashboard-page.component';
import { ScanOrderPageComponent } from './scan-order-page/scan-order-page.component';
import { InvoiceListPageComponent } from './invoice-list-page/invoice-list-page.component';
import { UserAccessPageComponent } from './user-access-page/user-access-page.component';
import { QuotationListPageComponent } from './quotation-list-page/quotation-list-page.component';
import { SalesPageComponent } from './sales-page/sales-page.component';
import { InventoryAddPageComponent } from './inventory-add-page/inventory-add-page.component';
import { InventoryStockPageComponent } from './inventory-stock-page/inventory-stock-page.component';
import { DraftsPageComponent } from './drafts-page/drafts-page.component';
import { PendingOrdersPageComponent } from './pending-orders-page/pending-orders-page.component';
import { InvoiceCreatePageComponent } from './invoice-create-page/invoice-create-page.component';
import { InvoicePrintPageComponent } from './invoice-print-page/invoice-print-page.component';
import {
  BusinessDetails,
  DraftType,
  GarmentSource,
  InvoiceForm,
  InvoiceSnapshot,
  InvoiceTotals,
  InventoryItem,
  InvoiceWorkspaceApi,
  OptionItem,
  OrderRecord,
  PaymentMethod,
  PrintablePage,
  ProductForm,
  ProductTotals,
  ProductValue,
  QuotationRecord,
  StoredOrder,
  StoredQuotation,
  WorkspaceDraft
} from './invoice.models';

@Component({
  selector: 'app-invoice',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, IonicModule, SidebarComponent, DashboardPageComponent, ScanOrderPageComponent, InvoiceListPageComponent, UserAccessPageComponent, QuotationListPageComponent, SalesPageComponent, InventoryAddPageComponent, InventoryStockPageComponent, DraftsPageComponent, PendingOrdersPageComponent, InvoiceCreatePageComponent, InvoicePrintPageComponent],
  providers: [DatePipe],
  templateUrl: './invoice.component.html',
  styleUrl: './invoice.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class InvoiceComponent implements InvoiceWorkspaceApi, OnDestroy, OnInit {
  @Input() userRole: WorkspaceRole = 'admin';
  @Input() isSuperAdmin = false;
  @Input() activeUserId: string | null = null;
  readonly salesSectionOptions: { section: WorkspaceSection; label: string }[] = [
    { section: 'dashboard', label: 'Dashboard' },
    { section: 'scanOrder', label: 'Scan Order Barcode' },
    { section: 'newOrder', label: 'New Order' },
    { section: 'pending', label: 'Pending Orders' },
    { section: 'invoiceCreation', label: 'Invoice Creation' },
    { section: 'invoiceList', label: 'Invoices' },
    { section: 'quotation', label: 'Create Quotation' },
    { section: 'quotationList', label: 'Quotations' },
    { section: 'print', label: 'Print / Download' },
    { section: 'sales', label: 'Sales' },
    { section: 'inventoryStock', label: 'Stock' },
    { section: 'drafts', label: 'Drafts' }
  ];
  readonly salesSections = signal<WorkspaceSection[]>(this.loadSalesSections());
  readonly newUser: { name: string; userId: string; password: string; role: WorkspaceRole } = { name: '', userId: '', password: '', role: 'sales' };
  readonly salesUsers = signal(this.loadSalesUsers());
  readonly passwordChangeFor = signal<string | null>(null);
  passwordChangeValue = '';
  readonly nameChangeFor = signal<string | null>(null);
  nameChangeValue = '';
  readonly roleChangeFor = signal<string | null>(null);
  roleChangeValue: WorkspaceRole = 'sales';
  @Output() readonly previewChange = new EventEmitter<boolean>();
  @Output() readonly sectionChange = new EventEmitter<WorkspaceSection>();

  @ViewChild('invoicePaper', { static: false }) invoicePaper?: ElementRef<HTMLElement>;
  @ViewChild('policyPaper', { static: false }) policyPaper?: ElementRef<HTMLElement>;
  @ViewChild('quotationPaper', { static: false }) quotationPaper?: ElementRef<HTMLElement>;
  @ViewChild('productCameraVideo') private productCameraVideo?: ElementRef<HTMLVideoElement>;

  private readonly fb = inject(FormBuilder);
  private readonly toastController = inject(ToastController);
  private readonly alertController = inject(AlertController);
  private readonly datePipe = inject(DatePipe);
  private readonly destroyRef = inject(DestroyRef);
  private readonly storageKey = 'peacePrintsInvoiceWorkspace';
  readonly workspace = this;

  readonly today = new Date();
  readonly generated = signal(false);
  readonly quotationGenerated = signal(false);
  readonly isExporting = signal(false);
  readonly printTakenAt = signal(new Date());
  readonly sidebarCollapsed = signal(false);
  readonly dashboardGraph = signal<'sales' | 'orders' | 'stock'>('sales');
  readonly activeSection = signal<WorkspaceSection>('dashboard');
  readonly pendingOrders = signal<OrderRecord[]>([]);
  readonly completedOrders = signal<OrderRecord[]>([]);
  readonly savedQuotations = signal<QuotationRecord[]>([]);
  readonly savedDrafts = signal<WorkspaceDraft[]>([]);
  readonly inventoryItems = signal<InventoryItem[]>([]);
  readonly lowStockItems = () => this.inventoryItems().filter((item) => item.quantity <= item.lowStockAt);
  inventoryDraft: Omit<InventoryItem, 'id' | 'updatedAt'> = {
    productCode: '', name: '', category: 'Regular T-Shirt', color: '', size: '', quantity: 0, lowStockAt: 5
  };
  editingInventoryId: string | null = null;
  inventorySearch = '';
  selectedStockCategory = 'All';
  readonly reviewOrder = signal<OrderRecord | null>(null);
  readonly scannedOrder = signal<OrderRecord | null>(null);
  readonly scanCode = signal('');
  readonly scanAttempted = signal(false);
  readonly scannerActive = signal(false);
  readonly productCameraActive = signal(false);
  readonly signatureImage = 'assets/Puneeth Gowda Signature Flourish.png';
  readonly scanError = signal('');
  readonly invoiceListPageIndex = signal(0);
  invoiceSearch = '';
  invoiceSortBy: 'date' | 'invoice' | 'order' | 'customer' | 'total' = 'date';
  invoiceSortDirection: 'asc' | 'desc' = 'desc';
  readonly quotationListPageIndex = signal(0);
  quotationSearch = '';
  quotationSortBy: 'date' | 'quotation' | 'customer' | 'total' = 'date';
  quotationSortDirection: 'asc' | 'desc' = 'desc';
  readonly savedListPageSize = 10;
  private readonly currentQuotationId = signal<string | null>(null);
  private currentDraftId: string | null = null;
  private currentDraftType: DraftType | null = null;
  private scanLookupTimer?: ReturnType<typeof setTimeout>;
  private readonly barcodeReader = new BrowserMultiFormatReader();
  private scannerControls?: IScannerControls;
  private productCameraStream?: MediaStream;
  private productCameraIndex = -1;
  private productCameraSide: 'front' | 'back' = 'front';
  readonly logoPath = 'assets/peaceprintslogo.png';
  readonly states = ['Karnataka', 'Tamil Nadu', 'Kerala', 'Andhra Pradesh', 'Telangana', 'Maharashtra', 'Other'];

  readonly business: BusinessDetails = {
    name: "PeacePrint's",
    addressLines: [
      'No 20 Jayamma MariGowda Nilaya, ',
      'Benaka Enclave, Thotadagudadhalli village',
      'Bangalore 560073 Karnataka, India',
      'State Code : 29',
      'GSTIN: Not Registered'
    ],
    phone: '7892866463',
    email: 'thepeaceprints@gmail.com',
    udyamRegistrationNumber: 'UDYAM-KR-03-0583853',
    invoiceDisplayName: 'Peace Prints',
    invoiceTagline: 'CUSTOM PRINTING & PERSONALIZED PRODUCTS',
    invoiceAddressLines: [
      'No. 20, Jayamma MariGowda Nilaya,',
      'Benaka Enclave, Thotadagudadhalli Village,',
      'Bengaluru – 560073, Karnataka, India.'
    ],
    stateCode: '29',
    gstin: 'Not Registered',
    udyamLabel: 'Udyam Registration No.:',
    stateCodeLabel: 'State Code:',
    gstinLabel: 'GSTIN:',
    phoneLabel: 'Phone:',
    emailLabel: 'Email:',
    soldByLabel: 'Sold By'
  };

  readonly productTypes: OptionItem[] = [
    { label: 'Regular T-Shirt', code: 'REG' },
    { label: 'Oversized T-Shirt', code: 'OVR' },
    { label: 'Hoodie', code: 'HOD' },
    { label: 'Sweatshirt', code: 'SWT' },
    { label: 'Polo T-Shirt', code: 'POL' },
    { label: 'Full Sleeve T-Shirt', code: 'FSL' },
    { label: 'Tank Top', code: 'TNK' },
    { label: 'Jersey', code: 'JRS' },
    { label: 'Jacket', code: 'JKT' },
    { label: 'Cap', code: 'CAP' },
    { label: 'Mug', code: 'MUG' },
    { label: 'Sticker', code: 'STK' },
    { label: 'Poster', code: 'PST' }
  ];

  readonly colors: OptionItem[] = [
    { label: 'Brown', code: 'BRN' },
    { label: 'Navy Blue', code: 'NVY' },
    { label: 'White', code: 'WHT' },
    { label: 'Royal Blue', code: 'RBE' },
    { label: 'Light Grey', code: 'LGR' },
    { label: 'Green', code: 'GRN' },
    { label: 'Beige', code: 'BEG' },
    { label: 'Purple', code: 'PUR' },
    { label: 'Dusty Pink', code: 'DUST' },
    { label: 'Sky Blue', code: 'SKB' },
    { label: 'Light Purple', code: 'LPU' },
    { label: 'Red', code: 'RED' },
    { label: 'Dark Teal', code: 'DTE' },
    { label: 'Light Pink', code: 'LPK' },
    { label: 'Light Blue', code: 'LBL' },
    { label: 'Black', code: 'BLC' },
    { label: 'Light Yellow', code: 'LYL' },
    { label: 'Orange', code: 'ORG' },
    { label: 'Yellow', code: 'YLW' },
    { label: 'Teal', code: 'TEL' },
    { label: 'Dark Purple', code: 'DPU' },
    { label: 'Maroon', code: 'MRN' },
    { label: 'Pink', code: 'PNK' },
    { label: 'Olive Green', code: 'OLG' }
  ];

  readonly sizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
  readonly garmentSources: { label: string; value: GarmentSource }[] = [
    { label: "PeacePrint's", value: 'peace-prints' },
    { label: 'Customer Supplied', value: 'customer' }
  ];
  readonly inventorySizes = ['One Size', ...this.sizes, '11 oz', '12 oz', 'A4', 'A3', 'Other'];
  readonly paymentMethods: PaymentMethod[] = ['PARTIAL PREPAYMENT', 'COD', 'CASH', 'UPI'];
  readonly quotationPaymentMethods: PaymentMethod[] = ['PARTIAL PREPAYMENT', 'COD', 'UPI', 'CASH'];

  readonly invoiceForm: InvoiceForm = this.fb.nonNullable.group({
    customerName: ['', [Validators.required, Validators.minLength(2)]],
    mobileNumber: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    address: ['', [Validators.required, Validators.minLength(5)]],
    city: ['', Validators.required],
    state: ['Karnataka', Validators.required],
    pincode: ['', [Validators.pattern(/^\d{6}$/)]],
    invoiceNumber: [this.createInvoiceNumber(), Validators.required],
    invoiceDate: [this.toInputDate(this.today), Validators.required],
    orderNumber: [this.createOrderNumber(), Validators.required],
    orderDate: [this.toInputDate(this.today), Validators.required],
    channel: ['Direct', Validators.required],
    paymentMethod: ['PARTIAL PREPAYMENT' as PaymentMethod, Validators.required],
    awbNumber: [''],
    advancePayment: [0, [Validators.required, Validators.min(0)]],
    products: this.fb.array<ProductForm>([])
  });

  readonly products = this.invoiceForm.controls.products;

  constructor() {
    effect(() => this.sectionChange.emit(this.activeSection()));
    addIcons({
      addOutline,
      arrowBackOutline,
      cameraOutline,
      cubeOutline,
      createOutline,
      downloadOutline,
      documentTextOutline,
      logoInstagram,
      printOutline,
      searchOutline,
      trashOutline
    });

    this.restoreState();
    this.invoiceForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.persistState());
    setTimeout(() => this.showLowStockPopup(), 500);
  }

  toggleSidebar(): void {
    this.sidebarCollapsed.update((collapsed) => !collapsed);
  }

  async startCameraScan(video: HTMLVideoElement): Promise<void> {
    this.scanError.set('');
    try {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        this.scanError.set('Camera scanning needs a secure connection. Open the app through HTTPS or use localhost.');
        return;
      }

      if (Capacitor.isNativePlatform()) {
        let permission = await Camera.checkPermissions();
        if (permission.camera !== 'granted') {
          permission = await Camera.requestPermissions({ permissions: ['camera'] });
        }
        if (permission.camera !== 'granted') {
          this.scanError.set('Camera permission is off. Allow it in your device Settings, then try again.');
          return;
        }
      }

      this.scannerActive.set(true);
      const onScanResult = (result: any, _error: any, scanControls: any): void => {
        if (!result) {
          return;
        }
        scanControls.stop();
        this.scannerControls = undefined;
        this.scannerActive.set(false);
        this.scanCode.set(result.getText());
        this.lookupScannedOrder();
      };
      const cameraConstraints: MediaStreamConstraints[] = Capacitor.isNativePlatform()
        ? [
            { audio: false, video: { facingMode: { ideal: 'environment' } } },
            { audio: false, video: true }
          ]
        : [
            { audio: false, video: true },
            { audio: false, video: { facingMode: { ideal: 'user' } } }
          ];
      let controls;
      let lastCameraError: unknown;
      for (const constraints of cameraConstraints) {
        try {
          controls = await this.barcodeReader.decodeFromConstraints(constraints, video, onScanResult);
          break;
        } catch (cameraError) {
          lastCameraError = cameraError;
          console.warn('Could not start camera with constraints; trying another camera mode', cameraError);
        }
      }
      if (!controls) {
        throw lastCameraError;
      }
      if (this.scannerActive()) {
        this.scannerControls = controls;
      } else {
        controls.stop();
      }
    } catch (error) {
      this.scannerActive.set(false);
      console.error('Camera scanner could not start', error);
      const errorName = typeof error === 'object' && error !== null && 'name' in error
        ? String((error as { name: unknown }).name)
        : '';
      if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError') {
        this.scanError.set(Capacitor.isNativePlatform()
          ? "Camera access was denied. Allow Camera for PeacePrint's in device Settings and try again."
          : 'Camera access was denied. Allow camera access for this site in your browser settings and try again.');
      } else if (errorName === 'NotFoundError' || errorName === 'DevicesNotFoundError') {
        let visibleCameraCount = 0;
        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          visibleCameraCount = devices.filter((device) => device.kind === 'videoinput').length;
        } catch {
          // Keep the original camera error if device enumeration is blocked by the browser.
        }
        this.scanError.set(visibleCameraCount > 0
          ? 'Your browser can see a camera, but could not start it. Close apps using the camera and allow camera access for this site.'
          : 'Your browser cannot see a camera. In Windows, enable Settings > Privacy & security > Camera > Camera access and Let desktop apps access your camera, then allow camera access in your browser and reload this page.');
      } else if (errorName === 'NotReadableError' || errorName === 'TrackStartError') {
        this.scanError.set('The camera is busy in another app. Close it there and try again.');
      } else {
        this.scanError.set('Could not start the camera. Check camera permission and try again.');
      }
    }
  }

  stopCameraScan(): void {
    this.scannerControls?.stop();
    this.scannerControls = undefined;
    this.scannerActive.set(false);
  }

  ngOnInit(): void {
    if (!this.isSuperAdmin && !this.canSalesAccess(this.activeSection())) {
      this.activeSection.set(this.userSections()[0] ?? 'invoiceList');
    }
  }

  ngOnDestroy(): void {
    this.stopCameraScan();
    this.cancelProductCamera();
    if (this.scanLookupTimer) {
      clearTimeout(this.scanLookupTimer);
    }
  }

  selectSection(section: WorkspaceSection): void {
    if (!this.isSuperAdmin && !this.canSalesAccess(section)) return;
    this.saveCurrentDraft();
    if (section !== 'print') {
      this.generated.set(false);
      this.quotationGenerated.set(false);
      this.previewChange.emit(false);
    }

    const nextDraftType: DraftType | null = section === 'quotation' ? 'quotation'
      : section === 'newOrder' ? 'newOrder'
      : section === 'invoiceCreation' ? 'invoice' : null;
    if (nextDraftType) this.setDraftContext(nextDraftType, section === 'newOrder');
    this.activeSection.set(section);

    if (section === 'quotation') {
      this.prepareQuotationForm();
    } else if (section === 'newOrder') {
      this.resetOrderForm();
      this.reviewOrder.set(null);
    } else if (section === 'invoiceCreation') {
      this.prepareOrderForm();
    }

    this.persistState();
  }

  hasSalesSection(section: WorkspaceSection): boolean {
    return this.canSalesAccess(section);
  }

  hasUserSection(user: { userId: string; permissions?: WorkspaceSection[] }, section: WorkspaceSection): boolean {
    return (user.permissions ?? this.salesSections()).includes(section);
  }

  setUserSection(userId: string, section: WorkspaceSection, enabled: boolean): void {
    const user = this.salesUsers().find((entry) => entry.userId === userId);
    const currentPermissions = user?.permissions ?? [...this.salesSections()];
    if (!enabled && currentPermissions.length <= 1 && currentPermissions.includes(section)) {
      void this.showToast('Each user must have at least one workspace section.');
      return;
    }
    this.salesUsers.update((users) => users.map((user) => {
      if (user.userId !== userId) return user;
      const permissions = user.permissions ?? [...this.salesSections()];
      return { ...user, permissions: enabled
        ? permissions.includes(section) ? permissions : [...permissions, section]
        : permissions.filter((current) => current !== section) };
    }));
    this.saveSalesUsers();
  }

  createUser(): void {
    const name = this.newUser.name.trim();
    const userId = this.newUser.userId.trim();
    const password = this.newUser.password;
    if (!name || !userId || !password) {
      void this.showToast('Enter a name, username, and password.');
      return;
    }
    if (this.salesUsers().some((user) => user.userId.toLowerCase() === userId.toLowerCase())) {
      void this.showToast('That username already exists.');
      return;
    }
    this.salesUsers.update((users) => [...users, { name, userId, password, role: this.newUser.role, permissions: [...this.salesSections()] }]);
    this.saveSalesUsers();
    this.newUser.name = '';
    this.newUser.userId = '';
    this.newUser.password = '';
    this.newUser.role = 'sales';
    void this.showToast('User added.');
  }

  removeSalesUser(userId: string): void {
    if (!this.isSuperAdmin) return;
    this.salesUsers.update((users) => users.filter((user) => user.userId !== userId));
    this.saveSalesUsers();
  }

  startPasswordChange(userId: string): void {
    this.passwordChangeFor.set(this.passwordChangeFor() === userId ? null : userId);
    this.passwordChangeValue = '';
  }

  changeSalesPassword(userId: string): void {
    const password = this.passwordChangeValue;
    if (!password) {
      void this.showToast('Enter a new password.');
      return;
    }
    this.salesUsers.update((users) => users.map((user) => user.userId === userId ? { ...user, password } : user));
    this.saveSalesUsers();
    this.passwordChangeFor.set(null);
    this.passwordChangeValue = '';
    void this.showToast('Password updated.');
  }

  startNameChange(userId: string, currentName: string): void {
    this.nameChangeFor.set(this.nameChangeFor() === userId ? null : userId);
    this.nameChangeValue = currentName;
  }

  changeSalesName(userId: string): void {
    const name = this.nameChangeValue.trim();
    if (!name) {
      void this.showToast('Enter a name.');
      return;
    }
    this.salesUsers.update((users) => users.map((user) => user.userId === userId ? { ...user, name } : user));
    this.saveSalesUsers();
    this.nameChangeFor.set(null);
    this.nameChangeValue = '';
    void this.showToast('User name updated.');
  }

  startRoleChange(userId: string, currentRole: WorkspaceRole): void {
    this.roleChangeFor.set(this.roleChangeFor() === userId ? null : userId);
    this.roleChangeValue = currentRole;
  }

  changeSalesRole(userId: string): void {
    this.salesUsers.update((users) => users.map((user) => user.userId === userId ? { ...user, role: this.roleChangeValue } : user));
    this.saveSalesUsers();
    this.roleChangeFor.set(null);
    void this.showToast('User role updated.');
  }

  userSections(): WorkspaceSection[] {
    return this.salesUsers().find((user) => user.userId.toLowerCase() === this.activeUserId?.toLowerCase())?.permissions ?? this.salesSections();
  }

  private loadSalesUsers(): { name: string; userId: string; password: string; role: WorkspaceRole; permissions?: WorkspaceSection[] }[] {
    try {
      const savedUsers = localStorage.getItem('peacePrintsSalesUsers');
      if (savedUsers) {
        const users = JSON.parse(savedUsers) as { name?: string; userId: string; password: string; role?: WorkspaceRole; permissions?: WorkspaceSection[] }[];
        return users.map((user) => ({ name: user.name || user.userId, userId: user.userId, password: user.password, role: user.role || 'sales', permissions: user.permissions }));
      }
      const legacy = localStorage.getItem('peacePrintsSalesCredentials');
      if (legacy) {
        const user = JSON.parse(legacy) as { userId?: string; password?: string };
        return user.userId && user.password ? [{ name: user.userId, userId: user.userId, password: user.password, role: 'sales' }] : [];
      }
    } catch {
      // Start with an empty user list if saved login data cannot be read.
    }
    return [];
  }

  private saveSalesUsers(): void {
    localStorage.setItem('peacePrintsSalesUsers', JSON.stringify(this.salesUsers()));
  }

  private canSalesAccess(section: WorkspaceSection): boolean {
    return this.isSuperAdmin || this.userSections().includes(section);
  }

  private loadSalesSections(): WorkspaceSection[] {
    const defaults: WorkspaceSection[] = ['invoiceCreation', 'invoiceList', 'quotation', 'quotationList', 'inventoryStock'];
    const configurable: WorkspaceSection[] = this.salesSectionOptions.map((option) => option.section);
    try {
      const stored = localStorage.getItem('peacePrintsSalesSections');
      if (!stored) return defaults;
      const parsed: unknown = JSON.parse(stored);
      return Array.isArray(parsed)
        ? parsed.filter((section): section is WorkspaceSection => configurable.includes(section as WorkspaceSection))
        : defaults;
    } catch {
      return defaults;
    }
  }

  resumeDraft(draft: WorkspaceDraft): void {
    this.currentDraftId = draft.id;
    this.currentDraftType = draft.type;
    this.activeSection.set(draft.type === 'quotation' ? 'quotation' : draft.type === 'newOrder' ? 'newOrder' : 'invoiceCreation');
    this.loadSnapshotToForm(draft.data);
    this.reviewOrder.set(null);
    this.generated.set(false);
    this.quotationGenerated.set(false);
    this.previewChange.emit(false);
    this.currentQuotationId.set(null);
    this.persistState();
    setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 60);
  }

  deleteDraft(draft: WorkspaceDraft): void {
    this.savedDrafts.update((drafts) => drafts.filter((item) => item.id !== draft.id));
    if (this.currentDraftId === draft.id) {
      this.currentDraftId = null;
      this.currentDraftType = null;
      this.resetOrderForm();
    }
    this.persistState();
  }

  saveInventoryItem(): void {
    if (this.userRole !== 'admin') return;
    const draft = this.inventoryDraft;
    if (!draft.productCode.trim() || !draft.name.trim() || !draft.category.trim() || draft.quantity < 0 || draft.lowStockAt < 0) {
      void this.showToast('Enter a product code, item name, and valid stock amounts.');
      return;
    }
    const productCode = draft.productCode.trim().toUpperCase();
    const colorCode = this.inventoryColorCode(draft.color);
    const sizeCode = draft.size.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '');
    const baseCode = productCode.replace(/-\d+$/, '');
    const sku = [baseCode, colorCode, sizeCode].filter(Boolean).join('-');
    const duplicateSku = this.inventoryItems().some((item) => item.sku === sku && item.id !== this.editingInventoryId);
    if (duplicateSku) {
      void this.showToast(`Variant code ${sku} is already in use.`);
      return;
    }
    const item: InventoryItem = {
      ...draft,
      productCode,
      sku,
      name: draft.name.trim(),
      id: this.editingInventoryId ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      updatedAt: new Date().toISOString()
    };
    this.inventoryItems.update((items) => this.editingInventoryId
      ? items.map((current) => current.id === this.editingInventoryId ? item : current)
      : [item, ...items]);
    this.resetInventoryDraft();
    this.persistState();
    if (item.quantity <= item.lowStockAt) void this.showLowStockPopup();
  }

  editInventoryItem(item: InventoryItem): void {
    if (this.userRole !== 'admin') return;
    this.editingInventoryId = item.id;
    this.inventoryDraft = {
      productCode: item.productCode, name: item.name, category: item.category, color: item.color, size: item.size,
      quantity: item.quantity, lowStockAt: item.lowStockAt
    };
  }

  cancelInventoryEdit(): void {
    this.resetInventoryDraft();
  }

  adjustInventory(item: InventoryItem, amount: number): void {
    if (this.userRole !== 'admin') return;
    const quantity = Math.max(0, item.quantity + amount);
    this.inventoryItems.update((items) => items.map((current) => current.id === item.id
      ? { ...current, quantity, updatedAt: new Date().toISOString() }
      : current));
    this.persistState();
    if (quantity <= item.lowStockAt) void this.showLowStockPopup();
  }

  private resetInventoryDraft(): void {
    this.editingInventoryId = null;
    this.inventoryDraft = { productCode: '', name: '', category: 'Regular T-Shirt', color: '', size: '', quantity: 0, lowStockAt: 5 };
  }

  totalStockUnits(): number {
    return this.inventoryItems().reduce((total, item) => total + Number(item.quantity || 0), 0);
  }

  filteredInventoryItems(): InventoryItem[] {
    const query = this.inventorySearch.trim().toLowerCase();
    return this.inventoryItems().filter((item) =>
      (this.selectedStockCategory === 'All' || item.category === this.selectedStockCategory) &&
      (!query || [item.productCode, item.sku, item.name, item.category, item.color, item.size]
        .some((value) => (value ?? '').toLowerCase().includes(query)))
    );
  }

  inventoryCategories(): string[] {
    return ['All', ...new Set(this.inventoryItems().map((item) => item.category).filter(Boolean))];
  }

  selectStockCategory(category: string): void {
    this.selectedStockCategory = category;
  }

  private inventoryColorCode(color: string): string {
    const normalized = color.trim().toLowerCase();
    if (!normalized) return '';
    const known = this.colors.find((item) => item.label.toLowerCase() === normalized);
    if (known) return known.code;
    return normalized.split(/\s+/).map((part) => part[0]).join('').toUpperCase().slice(0, 4);
  }

  private async showLowStockPopup(): Promise<void> {
    const low = this.lowStockItems();
    if (!low.length) return;
    const message = low.map((item) => `${item.name}${item.color ? ` · ${item.color}` : ''}${item.size ? ` · ${item.size}` : ''}: ${item.quantity} left (alert at ${item.lowStockAt})`).join('<br>');
    const alert = await this.alertController.create({
      header: 'Low stock alert',
      subHeader: `${low.length} item${low.length === 1 ? '' : 's'} need attention`,
      message,
      buttons: [{ text: 'View stock', handler: () => this.selectSection('inventoryStock') }, 'OK']
    });
    await alert.present();
  }

  onScanCodeInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.scanCode.set(value);
    this.scannedOrder.set(null);
    this.scanAttempted.set(false);
    if (this.scanLookupTimer) {
      clearTimeout(this.scanLookupTimer);
    }
    if (value.trim()) {
      this.scanLookupTimer = setTimeout(() => this.lookupScannedOrder(), 350);
    }
  }

  lookupScannedOrder(): void {
    const code = this.scanCode().trim().toLocaleLowerCase();
    if (!code) {
      return;
    }

    const orders = [...this.pendingOrders(), ...this.completedOrders()];
    const match = orders.find((order) =>
      order.data.orderNumber.trim().toLocaleLowerCase() === code ||
      order.data.awbNumber.trim().toLocaleLowerCase() === code
    ) ?? null;
    this.scannedOrder.set(match);
    this.scanAttempted.set(true);
  }

  addProduct(): void {
    this.products.push(this.createProductRow());
  }

  async startProductCamera(index: number, side: 'front' | 'back' = 'front'): Promise<void> {
    try {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        await this.showToast('Live camera needs HTTPS or localhost and camera permission.');
        return;
      }
      this.cancelProductCamera();
      this.productCameraIndex = index;
      this.productCameraSide = side;
      this.productCameraActive.set(true);
      this.productCameraStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      const video = this.productCameraVideo?.nativeElement;
      if (!video) throw new Error('Camera preview not ready');
      video.srcObject = this.productCameraStream;
      await video.play();
    } catch {
      this.cancelProductCamera();
      await this.showToast('Could not open live camera. Check camera permission and try again.');
    }
  }

  takeProductPhoto(): void {
    const video = this.productCameraVideo?.nativeElement;
    if (!video || !video.videoWidth || this.productCameraIndex < 0) return;
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 480 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext('2d');
    if (!context) return;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const image = canvas.toDataURL('image/jpeg', 0.62);
    const row = this.products.at(this.productCameraIndex);
    if (this.productCameraSide === 'back') row?.controls.imageBackDataUrl.setValue(image);
    else row?.controls.imageDataUrl.setValue(image);
    this.cancelProductCamera();
    void this.showToast('Product photo saved with this invoice.');
  }

  cancelProductCamera(): void {
    this.productCameraStream?.getTracks().forEach((track) => track.stop());
    this.productCameraStream = undefined;
    if (this.productCameraVideo?.nativeElement) this.productCameraVideo.nativeElement.srcObject = null;
    this.productCameraActive.set(false);
    this.productCameraIndex = -1;
  }

  firstProductImage(): string {
    return this.products.at(0)?.controls.imageDataUrl.value ?? '';
  }

  firstProductBackImage(): string {
    return this.products.at(0)?.controls.imageBackDataUrl.value ?? '';
  }

  clearProductImages(index: number): void {
    const row = this.products.at(index);
    row?.controls.imageDataUrl.setValue('');
    row?.controls.imageBackDataUrl.setValue('');
  }

  removeProductImage(index: number, side: 'front' | 'back'): void {
    const row = this.products.at(index);
    if (side === 'back') row?.controls.imageBackDataUrl.setValue('');
    else row?.controls.imageDataUrl.setValue('');
  }

  removeProduct(index: number): void {
    this.products.removeAt(index);
  }

  placeOrder(): void {
    this.invoiceForm.markAllAsTouched();
    if (this.products.length === 0) {
      this.showToast('Add at least one product before submitting the order.');
      return;
    }
    if (this.invoiceForm.invalid) {
      this.showToast('Please complete customer details and item price list before submitting the order.');
      return;
    }

    const order = this.createOrderRecord('pending');
    this.completeCurrentDraft();
    this.pendingOrders.update((orders) => [order, ...orders]);
    this.rememberNumbers();
    this.resetOrderForm();
    this.persistState();
    this.generated.set(false);
    this.quotationGenerated.set(false);
    this.previewChange.emit(false);
    this.activeSection.set('pending');
    this.showToast('Order submitted to Pending Orders.');
  }

  completePendingOrder(order: OrderRecord): void {
    this.saveCurrentDraft();
    this.setDraftContext('invoice', true);
    this.pendingOrders.update((orders) => orders.filter((item) => item.id !== order.id));
    const invoiceReadyOrder: OrderRecord = {
      ...order,
      status: 'invoice-ready',
      totals: this.totalsForSnapshot(order.data),
      itemCount: this.itemCountForSnapshot(order.data)
    };
    this.activeSection.set('invoiceCreation');
    this.reviewOrder.set(invoiceReadyOrder);
    this.loadSnapshotToForm(invoiceReadyOrder.data);
    this.persistState();
    this.generated.set(false);
    this.quotationGenerated.set(false);
    this.previewChange.emit(false);
    setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 60);
  }

  generateInvoice(): void {
    this.invoiceForm.markAllAsTouched();
    if (this.products.length === 0) {
      this.showToast('Add at least one product before creating the invoice.');
      return;
    }
    if (this.invoiceForm.invalid) {
      this.showToast('Please complete all required fields before creating the invoice.');
      return;
    }

    const editingOrder = this.reviewOrder();
    const finalOrder = this.createOrderRecord('completed', editingOrder?.id);
    this.completeCurrentDraft();
    this.completedOrders.update((orders) => [
      finalOrder,
      ...orders.filter((order) => !this.isSameSavedInvoice(order, finalOrder))
    ]);
    this.invoiceListPageIndex.set(0);
    this.reviewOrder.set(null);
    // The completed record is already stored above. Clear the editor so the
    // next invoice starts fresh while keeping the saved invoice available in
    // the completed invoices list.
    this.rememberNumbers();
    this.resetOrderForm();
    this.generated.set(false);
    this.quotationGenerated.set(false);
    this.previewChange.emit(false);
    this.activeSection.set('invoiceList');
    this.persistState();
    this.showToast('Invoice saved.');
  }

  openInvoice(order: OrderRecord): void {
    if (!this.isSuperAdmin && !this.canSalesAccess('print')) return;
    this.loadSnapshotToForm(order.data);
    this.reviewOrder.set(null);
    this.generated.set(true);
    this.quotationGenerated.set(false);
    this.refreshPrintTakenAt();
    this.persistState();
    this.previewChange.emit(true);
    this.activeSection.set('print');
    setTimeout(() => this.invoicePaper?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  }

  editSavedInvoice(order: OrderRecord): void {
    if (this.userRole !== 'admin') return;
    this.saveCurrentDraft();
    this.setDraftContext('invoice', true);
    this.activeSection.set('invoiceCreation');
    this.loadSnapshotToForm(order.data);
    this.reviewOrder.set({
      ...order,
      status: 'invoice-ready'
    });
    this.generated.set(false);
    this.quotationGenerated.set(false);
    this.previewChange.emit(false);
    this.persistState();
    setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 60);
  }

  async downloadSavedInvoice(order: OrderRecord): Promise<void> {
    if (!this.isSuperAdmin && !this.canSalesAccess('print')) return;
    this.openInvoice(order);
    await this.waitForRender();
    await this.downloadPdf();
  }

  editInvoice(): void {
    this.saveCurrentDraft();
    this.setDraftContext('invoice', true);
    const currentInvoiceNumber = this.invoiceForm.controls.invoiceNumber.value;
    const currentOrderNumber = this.invoiceForm.controls.orderNumber.value;
    const completedOrder = this.completedOrders().find(
      (order) => order.data.invoiceNumber === currentInvoiceNumber && order.data.orderNumber === currentOrderNumber
    );

    if (completedOrder) {
      this.reviewOrder.set({
        ...completedOrder,
        status: 'invoice-ready'
      });
    } else if (!this.reviewOrder()) {
      this.reviewOrder.set(this.createOrderRecord('invoice-ready'));
    }

    this.generated.set(false);
    this.quotationGenerated.set(false);
    this.previewChange.emit(false);
    this.activeSection.set('invoiceCreation');
    this.persistState();
    setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 60);
  }

  startNewOrder(): void {
    this.saveCurrentDraft();
    this.setDraftContext('newOrder', true);
    this.activeSection.set('newOrder');
    this.resetOrderForm();
    this.reviewOrder.set(null);
    this.generated.set(false);
    this.quotationGenerated.set(false);
    this.persistState();
    this.previewChange.emit(false);
  }

  async downloadPdf(): Promise<void> {
    if (!this.generated()) {
      this.generateInvoice();
      await this.waitForRender();
    }

    const pages = this.getPrintablePages();
    if (!pages) {
      this.showToast('Invoice preview is not ready. Please try Download again.');
      return;
    }

    this.isExporting.set(true);
    try {
      this.refreshPrintTakenAt();
      document.body.classList.add('pdf-export');
      await this.waitForRender();

      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

      for (const [index, element] of pages.entries()) {
        const canvas = await html2canvas(element, {
          scale: 3,
          backgroundColor: '#ffffff',
          useCORS: true,
          logging: false,
          windowWidth: element.scrollWidth,
          windowHeight: element.scrollHeight
        });
        const image = canvas.toDataURL('image/png', 1);
        if (index > 0) {
          pdf.addPage('a4', 'p');
        }
        this.addCanvasToA4Page(pdf, canvas, image);
      }

      const filename = `${this.pdfFilenamePart(this.invoiceForm.controls.customerName.value)}_PEACE_PRINTS_INVOICE_${this.pdfFilenamePart(this.invoiceForm.controls.invoiceNumber.value)}.pdf`;
      await this.saveGeneratedPdf(pdf, filename);
    } catch (error) {
      console.error('Unable to create invoice PDF', error);
      this.showToast('Could not download the invoice PDF. Please try again.');
    } finally {
      document.body.classList.remove('pdf-export');
      this.isExporting.set(false);
    }
  }

  generateQuotation(): void {
    this.invoiceForm.markAllAsTouched();
    if (this.products.length === 0) {
      this.showToast('Add at least one product before creating the quotation.');
      return;
    }
    if (this.invoiceForm.invalid) {
      this.showToast('Please complete customer details and item price list before creating the quotation.');
      return;
    }

    const quotation = this.createQuotationRecord();
    this.completeCurrentDraft();
    this.savedQuotations.update((quotations) => [quotation, ...quotations.filter((item) => item.id !== quotation.id)]);
    this.quotationListPageIndex.set(0);
    this.currentQuotationId.set(quotation.id);
    this.generated.set(false);
    this.quotationGenerated.set(true);
    this.refreshPrintTakenAt();
    this.rememberQuotationNumber();
    this.persistState();
    this.previewChange.emit(true);
    setTimeout(() => this.quotationPaper?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  }

  openQuotation(quotation: QuotationRecord): void {
    if (!this.isSuperAdmin && !this.canSalesAccess('print')) return;
    this.loadSnapshotToForm(quotation.data);
    this.currentQuotationId.set(quotation.id);
    this.generated.set(false);
    this.quotationGenerated.set(true);
    this.refreshPrintTakenAt();
    this.persistState();
    this.previewChange.emit(true);
    setTimeout(() => this.quotationPaper?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  }

  editSavedQuotation(quotation: QuotationRecord): void {
    if (!this.isSuperAdmin && !this.canSalesAccess('quotation')) return;
    this.saveCurrentDraft();
    this.setDraftContext('quotation', true);
    this.activeSection.set('quotation');
    this.loadSnapshotToForm(quotation.data);
    this.currentQuotationId.set(quotation.id);
    this.generated.set(false);
    this.quotationGenerated.set(false);
    this.persistState();
    this.previewChange.emit(false);
    setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 60);
  }

  continueQuotationToOrder(quotation: QuotationRecord): void {
    if (!this.isSuperAdmin && !this.canSalesAccess('invoiceCreation')) return;
    this.saveCurrentDraft();
    this.setDraftContext('invoice', true);
    this.activeSection.set('invoiceCreation');
    this.loadSnapshotToForm(quotation.data);
    this.currentQuotationId.set(quotation.id);
    this.prepareOrderForm();
    this.reviewOrder.set(this.createOrderRecord('invoice-ready'));
    this.generated.set(false);
    this.quotationGenerated.set(false);
    this.persistState();
    this.previewChange.emit(false);
    setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 60);
  }

  async downloadSavedQuotation(quotation: QuotationRecord): Promise<void> {
    if (!this.isSuperAdmin && !this.canSalesAccess('print')) return;
    this.openQuotation(quotation);
    await this.waitForRender();
    await this.downloadQuotationPdf();
  }

  editQuotation(): void {
    this.quotationGenerated.set(false);
    this.persistState();
    this.previewChange.emit(false);
    this.activeSection.set('quotation');
    setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 60);
  }

  async downloadQuotationPdf(): Promise<void> {
    if (!this.quotationGenerated()) {
      this.generateQuotation();
      await this.waitForRender();
    }

    const page = this.quotationPaper?.nativeElement ?? document.querySelector<HTMLElement>('.quotation-paper.print-page');
    if (!page) {
      this.showToast('Quotation preview is not ready. Please try Download again.');
      return;
    }

    this.isExporting.set(true);
    try {
      this.refreshPrintTakenAt();
      document.body.classList.add('pdf-export');
      await this.waitForRender();

      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const canvas = await html2canvas(page, {
        scale: 3,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        windowWidth: page.scrollWidth,
        windowHeight: page.scrollHeight
      });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const maximumCanvasPageHeight = Math.floor(canvas.width * pageHeight / pageWidth);
      const quotationRows = Array.from(page.querySelectorAll<HTMLTableRowElement>('.quotation-product-table tbody tr'));
      const canvasScale = canvas.width / page.clientWidth;
      const pageTop = page.getBoundingClientRect().top;
      let startY = 0;
      let pageIndex = 0;

      while (startY < canvas.height) {
        let endY = Math.min(startY + maximumCanvasPageHeight, canvas.height);
        if (endY < canvas.height && quotationRows.length) {
          const safeRowEnds = quotationRows
            .map((row) => Math.round((row.getBoundingClientRect().bottom - pageTop) * canvasScale))
            .filter((rowEnd) => rowEnd > startY && rowEnd <= endY);
          if (safeRowEnds.length) endY = Math.max(...safeRowEnds);
        }

        const sliceHeight = Math.max(1, Math.ceil(endY - startY));
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = canvas.width;
        pageCanvas.height = sliceHeight;
        const context = pageCanvas.getContext('2d');
        if (!context) throw new Error('Could not prepare quotation PDF page.');
        context.drawImage(canvas, 0, startY, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);

        if (pageIndex > 0) pdf.addPage('a4', 'p');
        const pageImage = pageCanvas.toDataURL('image/png', 1);
        const printedHeight = sliceHeight * pageWidth / canvas.width;
        pdf.addImage(pageImage, 'PNG', 0, 0, pageWidth, printedHeight, undefined, 'FAST');
        startY = endY;
        pageIndex += 1;
      }

      const filename = `${this.pdfFilenamePart(this.invoiceForm.controls.customerName.value)}_PEACE_PRINTS_QUOTATION_${this.pdfFilenamePart(this.invoiceForm.controls.orderNumber.value)}.pdf`;
      await this.saveGeneratedPdf(pdf, filename);
    } catch (error) {
      console.error('Unable to create quotation PDF', error);
      this.showToast('Could not download the quotation PDF. Please try again.');
    } finally {
      document.body.classList.remove('pdf-export');
      this.isExporting.set(false);
    }
  }

  printQuotation(): void {
    if (!this.quotationGenerated()) {
      this.generateQuotation();
      if (this.invoiceForm.invalid) {
        return;
      }
    }

    this.refreshPrintTakenAt();
    document.body.classList.add('print-quotation-only');

    const cleanup = () => {
      document.body.classList.remove('print-quotation-only');
      window.removeEventListener('afterprint', cleanup);
    };

    window.addEventListener('afterprint', cleanup, { once: true });
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 500);
    }, 120);
  }

  printPage(page: PrintablePage): void {
    if (!this.generated()) {
      this.generateInvoice();
      if (this.invoiceForm.invalid) {
        return;
      }
    }

    const printClass = page === 'invoice' ? 'print-invoice-only' : page === 'policy' ? 'print-policy-only' : page === 'label' ? 'print-label-only' : 'print-barcode-only';
    this.refreshPrintTakenAt();
    document.body.classList.remove('print-invoice-only', 'print-policy-only', 'print-label-only', 'print-barcode-only');
    document.body.classList.add(printClass);
    document.documentElement.classList.toggle('print-label-only', page === 'label');
    document.documentElement.classList.toggle('print-barcode-only', page === 'barcode');
    const customPageStyle = page === 'label' || page === 'barcode' ? document.createElement('style') : null;
    if (customPageStyle) {
      customPageStyle.media = 'print';
      customPageStyle.textContent = page === 'label'
        ? '@page { size: 4in 6in; margin: 0; } @page label { size: 4in 6in; margin: 0; }'
        : '@page { size: 2in 1in; margin: 0; } @page barcode { size: 2in 1in; margin: 0; }';
      document.head.appendChild(customPageStyle);
    }

    const cleanup = () => {
      document.body.classList.remove(printClass);
      document.documentElement.classList.remove('print-label-only');
      document.documentElement.classList.remove('print-barcode-only');
      customPageStyle?.remove();
      window.removeEventListener('afterprint', cleanup);
    };

    window.addEventListener('afterprint', cleanup, { once: true });
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 500);
    }, 120);
  }

  productCode(row: ProductForm): string {
    const value = row.getRawValue();
    const typeCode = this.codeFor(this.productTypes, value.productType);
    const colorCode = this.codeFor(this.colors, value.color);
    const dateCode = this.toProductDateCode(this.invoiceForm.controls.invoiceDate.value);
    return `PP-${typeCode}-${colorCode}-${value.quantity || 0}-${value.size}-${dateCode}`;
  }

  productDisplayName(row: ProductForm): string {
    const value = row.getRawValue();
    const garmentSource = value.garmentSource === 'customer' ? ' / Customer Supplied' : '';
    return `${value.productType} / ${value.color} / ${value.size}${garmentSource}`;
  }

  invoiceProductDisplayName(row: ProductForm): string {
    const value = row.getRawValue();
    return `${value.productType} / ${value.color} / ${value.size}`;
  }

  rowTotals(row: ProductForm): ProductTotals {
    const value = row.getRawValue();
    const quantity = this.toNumber(value.quantity);
    const unitPrice = this.toNumber(value.unitPrice);
    const discount = this.toNumber(value.discount);
    const gstPercent = this.toNumber(value.gstPercent);
    const discountAmount = quantity * discount;
    const grossAmount = quantity * unitPrice;
    const discountPercent = grossAmount > 0 ? (discountAmount / grossAmount) * 100 : 0;
    const taxableValue = Math.max(quantity * (unitPrice - discount), 0);
    const splitTax = this.business.gstin === 'Not Registered' ? 0 : taxableValue * (gstPercent / 2 / 100);

    return {
      discountAmount,
      discountPercent,
      taxableValue,
      cgst: splitTax,
      sgst: splitTax,
      igst: 0,
      total: taxableValue + splitTax + splitTax
    };
  }

  invoiceTotals(): InvoiceTotals {
    const base = this.products.controls.reduce(
      (acc, row) => {
        const value = row.getRawValue();
        const totals = this.rowTotals(row);
        acc.discountAmount += totals.discountAmount;
        acc.grossAmount += this.toNumber(value.quantity) * this.toNumber(value.unitPrice);
        acc.taxableValue += totals.taxableValue;
        acc.cgst += totals.cgst;
        acc.sgst += totals.sgst;
        acc.igst += totals.igst;
        acc.netTotal += totals.total;
        return acc;
      },
      { discountAmount: 0, grossAmount: 0, taxableValue: 0, cgst: 0, sgst: 0, igst: 0, netTotal: 0 }
    );
    const advancePayment = this.toNumber(this.invoiceForm.controls.advancePayment.value);
    const discountPercent = base.grossAmount > 0 ? (base.discountAmount / base.grossAmount) * 100 : 0;

    return {
      ...base,
      discountPercent,
      advancePayment,
      balancePayment: Math.max(base.netTotal - advancePayment, 0)
    };
  }

  totalQuantity(): number {
    return this.products.controls.reduce((sum, row) => sum + this.toNumber(row.controls.quantity.value), 0);
  }

  customerArea(): string {
    const lines = this.invoiceForm.controls.address.value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const lastLine = lines[lines.length - 1] ?? '';
    return /,\s*India$/i.test(lastLine) ? lastLine.replace(/,\s*India$/i, '') : '';
  }

  customerCity(): string {
    return this.invoiceForm.controls.city.value.trim().replace(/\bBangaluru\b/gi, 'Bengaluru');
  }

  amountInWords(amount = this.invoiceTotals().netTotal): string {
    const totalPaise = Math.round(amount * 100);
    const rupees = Math.floor(totalPaise / 100);
    const paise = totalPaise % 100;
    const rupeeWords = `${this.numberToWords(rupees)} rupees`;
    return paise > 0 ? `${rupeeWords} and ${this.numberToWords(paise)} paise only` : `${rupeeWords} only`;
  }

  pendingBalance(): number {
    return this.invoiceTotals().balancePayment;
  }

  dashboardStats(): {
    totalOrders: number;
    completedOrders: number;
    pendingOrders: number;
    codOrders: number;
    postpaidOrders: number;
    totalItems: number;
    quotations: number;
  } {
    const pending = this.pendingOrders();
    const completed = this.completedOrders();
    const allOrders = [...pending, ...completed, ...(this.reviewOrder() ? [this.reviewOrder() as OrderRecord] : [])];

    return {
      totalOrders: allOrders.length,
      completedOrders: completed.length,
      pendingOrders: pending.length,
      codOrders: allOrders.filter((order) => order.data.paymentMethod === 'COD' || order.data.paymentMethod === 'CASH').length,
      postpaidOrders: allOrders.filter((order) => order.data.paymentMethod === 'POSTPAID').length,
      totalItems: allOrders.reduce((sum, order) => sum + order.itemCount, 0),
      quotations: this.savedQuotations().length
    };
  }

  salesTotal(): number {
    return this.completedOrders().reduce((sum, order) => sum + order.totals.netTotal, 0);
  }

  monthlySales(): { key: string; label: string; total: number; height: number }[] {
    const now = new Date();
    const months = Array.from({ length: 12 }, (_, index) => {
      const date = new Date(now.getFullYear(), index, 1);
      return {
        key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
        label: new Intl.DateTimeFormat('en', { month: 'short' }).format(date),
        total: 0
      };
    });
    const monthTotals = new Map(months.map((month) => [month.key, month]));

    this.completedOrders().forEach((order) => {
      const invoiceDate = new Date(`${order.data.invoiceDate}T00:00:00`);
      if (Number.isNaN(invoiceDate.getTime())) return;
      const key = `${invoiceDate.getFullYear()}-${String(invoiceDate.getMonth() + 1).padStart(2, '0')}`;
      const month = monthTotals.get(key);
      if (month) month.total += order.totals.netTotal;
    });

    const max = Math.max(...months.map((month) => month.total), 0);
    return months.map((month) => ({
      key: month.key,
      label: month.label,
      total: month.total,
      height: max === 0 ? 0 : Math.max(5, Math.round((month.total / max) * 100))
    }));
  }

  salesYear(): number {
    return new Date().getFullYear();
  }

  orderGraphData(): { label: string; value: number; width: number }[] {
    const values = [
      { label: 'Completed invoices', value: this.completedOrders().length },
      { label: 'Pending orders', value: this.pendingOrders().length },
      { label: 'Quotations', value: this.savedQuotations().length }
    ];
    const max = Math.max(...values.map((item) => item.value), 0);
    return values.map((item) => ({ ...item, width: max ? Math.max(4, item.value / max * 100) : 0 }));
  }

  inventoryGraphData(): { label: string; value: number; width: number }[] {
    const totals = new Map<string, number>();
    this.inventoryItems().forEach((item) => totals.set(item.category, (totals.get(item.category) ?? 0) + item.quantity));
    const values = [...totals.entries()].map(([label, value]) => ({ label, value }));
    const max = Math.max(...values.map((item) => item.value), 0);
    return values.map((item) => ({ ...item, width: max ? Math.max(4, item.value / max * 100) : 0 }));
  }

  pendingTotal(): number {
    return this.pendingOrders().reduce((sum, order) => sum + order.totals.netTotal, 0);
  }

  pagedInvoices(): OrderRecord[] {
    return this.pageItems(this.filteredInvoices(), this.invoiceListPageIndex());
  }

  filteredInvoices(): OrderRecord[] {
    const query = this.invoiceSearch.trim().toLocaleLowerCase();
    const items = this.completedOrders().filter((order) => !query || [
      order.data.invoiceNumber,
      order.data.orderNumber,
      order.data.customerName,
      order.data.mobileNumber,
      order.data.invoiceDate,
      this.formatDate(order.data.invoiceDate)
    ].some((value) => value.toLocaleLowerCase().includes(query)));
    const direction = this.invoiceSortDirection === 'asc' ? 1 : -1;
    return [...items].sort((left, right) => {
      let comparison = 0;
      switch (this.invoiceSortBy) {
        case 'invoice': comparison = left.data.invoiceNumber.localeCompare(right.data.invoiceNumber, undefined, { numeric: true }); break;
        case 'order': comparison = left.data.orderNumber.localeCompare(right.data.orderNumber, undefined, { numeric: true }); break;
        case 'customer': comparison = left.data.customerName.localeCompare(right.data.customerName); break;
        case 'total': comparison = left.totals.netTotal - right.totals.netTotal; break;
        default: comparison = left.data.invoiceDate.localeCompare(right.data.invoiceDate);
      }
      return comparison * direction;
    });
  }

  updateInvoiceSearch(value: string): void {
    this.invoiceSearch = value;
    this.invoiceListPageIndex.set(0);
  }

  updateInvoiceSort(value: string): void {
    if (['date', 'invoice', 'order', 'customer', 'total'].includes(value)) {
      this.invoiceSortBy = value as typeof this.invoiceSortBy;
      this.invoiceListPageIndex.set(0);
    }
  }

  toggleInvoiceSortDirection(): void {
    this.invoiceSortDirection = this.invoiceSortDirection === 'asc' ? 'desc' : 'asc';
    this.invoiceListPageIndex.set(0);
  }

  pagedQuotations(): QuotationRecord[] {
    return this.pageItems(this.filteredQuotations(), this.quotationListPageIndex());
  }

  filteredQuotations(): QuotationRecord[] {
    const query = this.quotationSearch.trim().toLocaleLowerCase();
    const items = this.savedQuotations().filter((quotation) => !query || [
      quotation.data.orderNumber,
      quotation.data.customerName,
      quotation.data.mobileNumber,
      quotation.data.orderDate,
      this.formatDate(quotation.data.orderDate)
    ].some((value) => value.toLocaleLowerCase().includes(query)));
    const direction = this.quotationSortDirection === 'asc' ? 1 : -1;
    return [...items].sort((left, right) => {
      let comparison = 0;
      switch (this.quotationSortBy) {
        case 'quotation': comparison = left.data.orderNumber.localeCompare(right.data.orderNumber, undefined, { numeric: true }); break;
        case 'customer': comparison = left.data.customerName.localeCompare(right.data.customerName); break;
        case 'total': comparison = left.totals.netTotal - right.totals.netTotal; break;
        default: comparison = left.data.orderDate.localeCompare(right.data.orderDate);
      }
      return comparison * direction;
    });
  }

  updateQuotationSearch(value: string): void {
    this.quotationSearch = value;
    this.quotationListPageIndex.set(0);
  }

  updateQuotationSort(value: string): void {
    if (['date', 'quotation', 'customer', 'total'].includes(value)) {
      this.quotationSortBy = value as typeof this.quotationSortBy;
      this.quotationListPageIndex.set(0);
    }
  }

  toggleQuotationSortDirection(): void {
    this.quotationSortDirection = this.quotationSortDirection === 'asc' ? 'desc' : 'asc';
    this.quotationListPageIndex.set(0);
  }

  invoiceListPageCount(): number {
    return this.pageCount(this.filteredInvoices().length);
  }

  quotationListPageCount(): number {
    return this.pageCount(this.filteredQuotations().length);
  }

  invoiceListStart(): number {
    return this.pageStart(this.filteredInvoices().length, this.invoiceListPageIndex());
  }

  invoiceListEnd(): number {
    return this.pageEnd(this.filteredInvoices().length, this.invoiceListPageIndex());
  }

  quotationListStart(): number {
    return this.pageStart(this.filteredQuotations().length, this.quotationListPageIndex());
  }

  quotationListEnd(): number {
    return this.pageEnd(this.filteredQuotations().length, this.quotationListPageIndex());
  }

  previousInvoicePage(): void {
    this.invoiceListPageIndex.update((index) => Math.max(index - 1, 0));
  }

  nextInvoicePage(): void {
    this.invoiceListPageIndex.update((index) => Math.min(index + 1, this.invoiceListPageCount() - 1));
  }

  previousQuotationPage(): void {
    this.quotationListPageIndex.update((index) => Math.max(index - 1, 0));
  }

  nextQuotationPage(): void {
    this.quotationListPageIndex.update((index) => Math.min(index + 1, this.quotationListPageCount() - 1));
  }

  isInvalid(control: AbstractControl): boolean {
    return control.invalid && (control.dirty || control.touched);
  }

  formatDate(value: string): string {
    return this.datePipe.transform(value, 'dd/MM/yyyy') ?? value;
  }

  formatPrintDateTime(): string {
    return this.datePipe.transform(this.printTakenAt(), 'dd/MM/yyyy, h:mm a') ?? '';
  }

  trackByIndex(index: number): number {
    return index;
  }

  trackByRecordId(_index: number, record: OrderRecord | QuotationRecord): string {
    return record.id;
  }

  private refreshPrintTakenAt(): void {
    this.printTakenAt.set(new Date());
  }

  private waitForRender(): Promise<void> {
    return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  }

  private pageItems<T>(items: T[], pageIndex: number): T[] {
    const start = pageIndex * this.savedListPageSize;
    return items.slice(start, start + this.savedListPageSize);
  }

  private pageCount(itemCount: number): number {
    return Math.max(Math.ceil(itemCount / this.savedListPageSize), 1);
  }

  private pageStart(itemCount: number, pageIndex: number): number {
    return itemCount ? pageIndex * this.savedListPageSize + 1 : 0;
  }

  private pageEnd(itemCount: number, pageIndex: number): number {
    return Math.min((pageIndex + 1) * this.savedListPageSize, itemCount);
  }

  private getPrintablePages(): [HTMLElement, HTMLElement] | null {
    const invoicePage = this.invoicePaper?.nativeElement ?? document.querySelector<HTMLElement>('.invoice-front.print-page');
    const policyPage = this.policyPaper?.nativeElement ?? document.querySelector<HTMLElement>('.policy-paper.print-page');

    return invoicePage && policyPage ? [invoicePage, policyPage] : null;
  }

  private createProductRow(): ProductForm {
    const row = this.fb.nonNullable.group({
      productType: ['Regular T-Shirt', Validators.required],
      color: ['Black', Validators.required],
      size: ['M', Validators.required],
      garmentSource: ['peace-prints' as GarmentSource, Validators.required],
      quantity: [1, [Validators.required, Validators.min(1)]],
      unitPrice: [499, [Validators.required, Validators.min(0)]],
      discount: [0, [Validators.required, Validators.min(0)]],
      gstPercent: [0, [Validators.required, Validators.min(0)]],
      imageDataUrl: [''],
      imageBackDataUrl: ['']
    });
    row.controls.gstPercent.disable({ emitEvent: false });
    return row;
  }

  private createProductRowFromValue(value: ProductValue): ProductForm {
    const row = this.fb.nonNullable.group({
      productType: [value.productType, Validators.required],
      color: [value.color, Validators.required],
      size: [value.size, Validators.required],
      garmentSource: [value.garmentSource ?? 'peace-prints', Validators.required],
      quantity: [value.quantity, [Validators.required, Validators.min(1)]],
      unitPrice: [value.unitPrice, [Validators.required, Validators.min(0)]],
      discount: [value.discount, [Validators.required, Validators.min(0)]],
      gstPercent: [value.gstPercent, [Validators.required, Validators.min(0)]],
      imageDataUrl: [value.imageDataUrl ?? ''],
      imageBackDataUrl: [value.imageBackDataUrl ?? '']
    });
    row.controls.gstPercent.disable({ emitEvent: false });
    return row;
  }

  private createOrderRecord(status: OrderRecord['status'], existingId?: string): OrderRecord {
    const data = this.snapshotForm();
    return {
      id: existingId ?? `${data.orderNumber}-${Date.now()}`,
      createdAt: new Date(),
      status,
      data,
      totals: this.totalsForSnapshot(data),
      itemCount: this.itemCountForSnapshot(data)
    };
  }

  private isSameSavedInvoice(left: OrderRecord, right: OrderRecord): boolean {
    return (
      left.id === right.id ||
      (left.data.invoiceNumber === right.data.invoiceNumber && left.data.orderNumber === right.data.orderNumber)
    );
  }

  private createQuotationRecord(): QuotationRecord {
    const data = this.snapshotForm();
    return {
      id: this.currentQuotationId() ?? data.orderNumber,
      createdAt: new Date(),
      data,
      totals: this.totalsForSnapshot(data),
      itemCount: this.itemCountForSnapshot(data)
    };
  }

  private snapshotForm(): InvoiceSnapshot {
    const value = this.invoiceForm.getRawValue();
    return {
      ...value,
      products: value.products.map((product) => ({ ...product }))
    };
  }

  private loadSnapshotToForm(data: InvoiceSnapshot): void {
    this.products.clear();
    data.products.forEach((product) => this.products.push(this.createProductRowFromValue(product)));
    this.invoiceForm.patchValue({
      customerName: data.customerName,
      mobileNumber: data.mobileNumber,
      address: data.address,
      city: data.city,
      state: data.state,
      pincode: data.pincode,
      invoiceNumber: data.invoiceNumber,
      invoiceDate: data.invoiceDate,
      orderNumber: data.orderNumber,
      orderDate: data.orderDate,
      channel: data.channel,
      paymentMethod: data.paymentMethod,
      awbNumber: data.awbNumber,
      advancePayment: data.advancePayment
    });
  }

  private resetOrderForm(): void {
    this.products.clear();
    this.invoiceForm.reset({
      customerName: '',
      mobileNumber: '',
      address: '',
      city: '',
      state: 'Karnataka',
      pincode: '',
      invoiceNumber: this.createInvoiceNumber(),
      invoiceDate: this.toInputDate(this.today),
      orderNumber: this.createOrderNumber(),
      orderDate: this.toInputDate(this.today),
      channel: 'Direct',
      paymentMethod: 'PARTIAL PREPAYMENT',
      awbNumber: '',
      advancePayment: 0
    });
  }

  private draftTypeForSection(): DraftType | null {
    const section = this.activeSection();
    if (section === 'newOrder') return 'newOrder';
    if (section === 'quotation') return 'quotation';
    if (section === 'invoiceCreation') return 'invoice';
    return null;
  }

  private setDraftContext(type: DraftType, forceNew = false): void {
    if (forceNew || this.currentDraftType !== type) {
      this.currentDraftType = type;
      this.currentDraftId = null;
    }
  }

  private saveCurrentDraft(): void {
    const type = this.draftTypeForSection();
    if (!type || this.generated() || this.quotationGenerated()) return;
    if (!this.currentDraftType) this.currentDraftType = type;
    if (this.currentDraftType !== type) return;

    const data = this.snapshotForm();
    const hasContent = Boolean(
      data.customerName.trim() || data.mobileNumber.trim() || data.address.trim() || data.products.length
    );
    const existing = this.savedDrafts().some((draft) => draft.id === this.currentDraftId);
    if (!hasContent && !existing) return;

    const id = this.currentDraftId ?? `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    this.currentDraftId = id;
    this.currentDraftType = type;
    const draft: WorkspaceDraft = { id, type, data, updatedAt: new Date().toISOString() };
    this.savedDrafts.update((drafts) => [draft, ...drafts.filter((item) => item.id !== id)]);
  }

  private completeCurrentDraft(): void {
    if (this.currentDraftId) {
      const completedId = this.currentDraftId;
      this.savedDrafts.update((drafts) => drafts.filter((draft) => draft.id !== completedId));
    }
    this.currentDraftId = null;
    this.currentDraftType = null;
  }

  private persistState(): void {
    this.saveCurrentDraft();
    const payload = {
      activeSection: this.activeSection(),
      currentDraftId: this.currentDraftId,
      currentDraftType: this.currentDraftType,
      generated: this.generated(),
      quotationGenerated: this.quotationGenerated(),
      sidebarCollapsed: this.sidebarCollapsed(),
      reviewOrder: this.reviewOrder() ? this.serializeOrder(this.reviewOrder() as OrderRecord) : null,
      pendingOrders: this.pendingOrders().map((order) => this.serializeOrder(order)),
      completedOrders: this.completedOrders().map((order) => this.serializeOrder(order)),
      savedQuotations: this.savedQuotations().map((quotation) => this.serializeQuotation(quotation)),
      savedDrafts: this.savedDrafts(),
      inventoryItems: this.inventoryItems(),
      form: this.snapshotForm()
    };

    localStorage.setItem(this.storageKey, JSON.stringify(payload));
  }

  private restoreState(): void {
    const raw = localStorage.getItem(this.storageKey);
    if (!raw) {
      return;
    }

    try {
      const parsed = JSON.parse(raw) as {
        activeSection?: WorkspaceSection;
        currentDraftId?: string | null;
        currentDraftType?: DraftType | null;
        generated?: boolean;
        quotationGenerated?: boolean;
        sidebarCollapsed?: boolean;
        reviewOrder?: StoredOrder | null;
        pendingOrders?: StoredOrder[];
        completedOrders?: StoredOrder[];
        savedQuotations?: StoredQuotation[];
        savedDrafts?: WorkspaceDraft[];
        inventoryItems?: InventoryItem[];
        form?: InvoiceSnapshot;
      };

      if (parsed.activeSection) {
        this.activeSection.set(parsed.activeSection);
      }

      this.currentDraftId = parsed.currentDraftId ?? null;
      this.currentDraftType = parsed.currentDraftType ?? null;

      if (typeof parsed.generated === 'boolean') {
        this.generated.set(parsed.generated);
        this.previewChange.emit(parsed.generated);
      }

      if (typeof parsed.quotationGenerated === 'boolean') {
        this.quotationGenerated.set(parsed.quotationGenerated);
        this.previewChange.emit(parsed.quotationGenerated);
      }

      if (typeof parsed.sidebarCollapsed === 'boolean') {
        this.sidebarCollapsed.set(parsed.sidebarCollapsed);
      }

      if (parsed.form) {
        this.loadSnapshotToForm(parsed.form);
      }

      if (parsed.reviewOrder) {
        this.reviewOrder.set(this.deserializeOrder(parsed.reviewOrder));
      }

      if (parsed.pendingOrders?.length) {
        this.pendingOrders.set(parsed.pendingOrders.map((order) => this.deserializeOrder(order)));
      }

      if (parsed.completedOrders?.length) {
        this.completedOrders.set(parsed.completedOrders.map((order) => this.deserializeOrder(order)));
      }

      if (parsed.savedQuotations?.length) {
        this.savedQuotations.set(parsed.savedQuotations.map((quotation) => this.deserializeQuotation(quotation)));
      }

      if (parsed.savedDrafts?.length) {
        this.savedDrafts.set(parsed.savedDrafts);
      }

      if (parsed.inventoryItems?.length) {
        this.inventoryItems.set(parsed.inventoryItems.map((item, index) => ({
          ...item,
          productCode: item.productCode || `PP-OLD-${String(index + 1).padStart(2, '0')}`,
          sku: item.sku || `${item.productCode || 'PP-OLD'}${item.color ? `-${this.inventoryColorCode(item.color)}` : ''}${item.size ? `-${item.size.toUpperCase().replace(/[^A-Z0-9]+/g, '')}` : ''}`
        })));
      }
    } catch (error) {
      // Keep the saved value intact so malformed or older data can be recovered.
      console.error('Unable to restore saved invoice workspace', error);
    }
  }

  private serializeOrder(order: OrderRecord): StoredOrder {
    return {
      ...order,
      createdAt: order.createdAt.toISOString()
    };
  }

  private deserializeOrder(order: StoredOrder): OrderRecord {
    return {
      ...order,
      createdAt: new Date(order.createdAt)
    };
  }

  private serializeQuotation(quotation: QuotationRecord): StoredQuotation {
    return {
      ...quotation,
      createdAt: quotation.createdAt.toISOString()
    };
  }

  private deserializeQuotation(quotation: StoredQuotation): QuotationRecord {
    return {
      ...quotation,
      createdAt: new Date(quotation.createdAt)
    };
  }

  private totalsForSnapshot(data: InvoiceSnapshot): InvoiceTotals {
    const base = data.products.reduce(
      (acc, product) => {
        const totals = this.productTotals(product);
        acc.discountAmount += totals.discountAmount;
        acc.grossAmount += this.toNumber(product.quantity) * this.toNumber(product.unitPrice);
        acc.taxableValue += totals.taxableValue;
        acc.cgst += totals.cgst;
        acc.sgst += totals.sgst;
        acc.igst += totals.igst;
        acc.netTotal += totals.total;
        return acc;
      },
      { discountAmount: 0, grossAmount: 0, taxableValue: 0, cgst: 0, sgst: 0, igst: 0, netTotal: 0 }
    );
    const advancePayment = this.toNumber(data.advancePayment);
    const discountPercent = base.grossAmount > 0 ? (base.discountAmount / base.grossAmount) * 100 : 0;

    return {
      ...base,
      discountPercent,
      advancePayment,
      balancePayment: Math.max(base.netTotal - advancePayment, 0)
    };
  }

  private productTotals(product: ProductValue): ProductTotals {
    const quantity = this.toNumber(product.quantity);
    const unitPrice = this.toNumber(product.unitPrice);
    const discount = this.toNumber(product.discount);
    const gstPercent = this.toNumber(product.gstPercent);
    const discountAmount = quantity * discount;
    const grossAmount = quantity * unitPrice;
    const discountPercent = grossAmount > 0 ? (discountAmount / grossAmount) * 100 : 0;
    const taxableValue = Math.max(quantity * (unitPrice - discount), 0);
    const splitTax = this.business.gstin === 'Not Registered' ? 0 : taxableValue * (gstPercent / 2 / 100);

    return {
      discountAmount,
      discountPercent,
      taxableValue,
      cgst: splitTax,
      sgst: splitTax,
      igst: 0,
      total: taxableValue + splitTax + splitTax
    };
  }

  private itemCountForSnapshot(data: InvoiceSnapshot): number {
    return data.products.reduce((sum, product) => sum + this.toNumber(product.quantity), 0);
  }

  private pdfFilenamePart(value: string): string {
    return value.trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/\s+/g, '_');
  }

  private async saveGeneratedPdf(pdf: jsPDF, filename: string): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      pdf.save(filename);
      return;
    }

    const base64 = pdf.output('datauristring').split(',')[1];
    const { uri } = await Filesystem.writeFile({
      path: filename,
      data: base64,
      directory: Directory.Cache
    });
    await Share.share({
      title: filename,
      files: [uri],
      dialogTitle: 'Save or share PDF'
    });
  }

  private addCanvasToA4Page(pdf: jsPDF, canvas: HTMLCanvasElement, image: string): void {
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const scale = Math.min(pageWidth / canvas.width, pageHeight / canvas.height);
    const imageWidth = canvas.width * scale;
    const imageHeight = canvas.height * scale;
    const left = (pageWidth - imageWidth) / 2;
    const top = (pageHeight - imageHeight) / 2;

    pdf.addImage(image, 'PNG', left, top, imageWidth, imageHeight, undefined, 'FAST');
  }

  private createInvoiceNumber(): string {
    return this.nextStoredNumber('peacePrintsLastInvoiceNumber', 25, 5, 'PP-INV-');
  }

  private createOrderNumber(): string {
    return this.nextStoredNumber('peacePrintsLastOrderNumber', 1100125, 7, 'PP-ORD-');
  }

  private createQuotationNumber(): string {
    return this.nextStoredNumber('peacePrintsLastQuotationNumber', 0, 4, 'PP-QUOTE-');
  }

  private nextStoredNumber(key: string, minimumLastNumber: number, width: number, prefix: string): string {
    const stored = Number(localStorage.getItem(key));
    const lastNumber = Number.isFinite(stored) && stored > minimumLastNumber ? stored : minimumLastNumber;
    return `${prefix}${String(lastNumber + 1).padStart(width, '0')}`;
  }

  private rememberNumbers(): void {
    this.rememberNumber('peacePrintsLastInvoiceNumber', this.invoiceForm.controls.invoiceNumber.value, 25);
    this.rememberNumber('peacePrintsLastOrderNumber', this.invoiceForm.controls.orderNumber.value, 1100125);
  }

  private rememberQuotationNumber(): void {
    this.rememberNumber('peacePrintsLastQuotationNumber', this.invoiceForm.controls.orderNumber.value, 0);
  }

  private prepareQuotationForm(): void {
    const quotationNumber = this.invoiceForm.controls.orderNumber.value;
    if (!quotationNumber.startsWith('PP-QUOTE-') && !quotationNumber.startsWith('PP-Qoute-')) {
      this.invoiceForm.patchValue({
        orderNumber: this.createQuotationNumber(),
        orderDate: this.toInputDate(this.today),
        paymentMethod: 'PARTIAL PREPAYMENT'
      });
    }
  }

  private prepareOrderForm(): void {
    const currentNumber = this.invoiceForm.controls.orderNumber.value;
    if (currentNumber.startsWith('PP-QUOTE-') || currentNumber.startsWith('PP-Qoute-')) {
      this.invoiceForm.patchValue({
        orderNumber: this.createOrderNumber(),
        orderDate: this.toInputDate(this.today),
        paymentMethod: 'PARTIAL PREPAYMENT'
      });
    }
  }

  private rememberNumber(key: string, value: string, minimumLastNumber: number): void {
    const numericValue = Number(value.replace(/\D/g, ''));
    const currentValue = Number(localStorage.getItem(key));
    const nextValue = Math.max(
      Number.isFinite(numericValue) ? numericValue : minimumLastNumber,
      Number.isFinite(currentValue) ? currentValue : minimumLastNumber
    );
    localStorage.setItem(key, String(nextValue));
  }

  private toInputDate(date: Date): string {
    return this.datePipe.transform(date, 'yyyy-MM-dd') ?? '';
  }

  private toProductDateCode(value: string): string {
    const date = value ? new Date(`${value}T00:00:00`) : this.today;
    return this.datePipe.transform(date, 'ddMMyy') ?? '';
  }

  private codeFor(options: OptionItem[], label: string): string {
    return options.find((item) => item.label === label)?.code ?? label.slice(0, 3).toUpperCase();
  }

  private toNumber(value: unknown): number {
    const numberValue = Number(value);
    return Number.isFinite(numberValue) ? numberValue : 0;
  }

  private async showToast(message: string): Promise<void> {
    const toast = await this.toastController.create({
      message,
      duration: 2400,
      position: 'top',
      color: 'dark'
    });
    await toast.present();
  }

  private numberToWords(value: number): string {
    if (value === 0) {
      return 'zero';
    }

    const ones = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
    const teens = ['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
    const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

    const convertBelowThousand = (num: number): string => {
      const words: string[] = [];
      if (num >= 100) {
        words.push(`${ones[Math.floor(num / 100)]} hundred`);
        num %= 100;
      }
      if (num >= 20) {
        words.push(tens[Math.floor(num / 10)]);
        num %= 10;
      }
      if (num >= 10) {
        words.push(teens[num - 10]);
        num = 0;
      }
      if (num > 0) {
        words.push(ones[num]);
      }
      return words.join(' ');
    };

    const parts: string[] = [];
    const crore = Math.floor(value / 10000000);
    value %= 10000000;
    const lakh = Math.floor(value / 100000);
    value %= 100000;
    const thousand = Math.floor(value / 1000);
    value %= 1000;

    if (crore) parts.push(`${crore < 1000 ? convertBelowThousand(crore) : this.numberToWords(crore)} crore`);
    if (lakh) parts.push(`${convertBelowThousand(lakh)} lakh`);
    if (thousand) parts.push(`${convertBelowThousand(thousand)} thousand`);
    if (value) parts.push(convertBelowThousand(value));

    return parts.join(' ');
  }
}
