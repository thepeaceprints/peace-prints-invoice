import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  analyticsOutline,
  bagCheckOutline,
  barcodeOutline,
  chevronBackOutline,
  chevronForwardOutline,
  documentTextOutline,
  downloadOutline,
  fileTrayFullOutline,
  cubeOutline,
  readerOutline,
  receiptOutline,
  globeOutline
} from 'ionicons/icons';

export type WorkspaceSection = 'dashboard' | 'newOrder' | 'quotation' | 'pending' | 'invoiceList' | 'quotationList' | 'invoiceCreation' | 'print' | 'sales' | 'scanOrder' | 'inventoryAdd' | 'inventoryStock' | 'drafts' | 'salesAccess';
export type WorkspaceRole = 'admin' | 'sales' | 'manager' | 'accounts' | 'inventory';

interface SidebarItem {
  label: string;
  icon: string;
  section: WorkspaceSection;
  href?: string;
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, IonicModule],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss'
})
export class SidebarComponent {
  @Input() userRole: WorkspaceRole = 'admin';
  @Input() isSuperAdmin = false;
  @Input() salesSections: WorkspaceSection[] = [];
  @Input({ required: true }) activeSection: WorkspaceSection = 'dashboard';
  @Input() collapsed = false;
  @Input() logoPath = 'assets/peaceprintslogo.png';

  @Output() readonly activeSectionChange = new EventEmitter<WorkspaceSection>();
  @Output() readonly collapsedChange = new EventEmitter<boolean>();

  readonly items: SidebarItem[] = [
    { label: 'Dashboard', icon: 'analytics-outline', section: 'dashboard' },
    { label: 'Scan Order Barcode', icon: 'barcode-outline', section: 'scanOrder' },
    { label: 'New Order', icon: 'document-text-outline', section: 'newOrder' },
    { label: 'Create Quotation', icon: 'reader-outline', section: 'quotation' },
    { label: 'Invoices', icon: 'receipt-outline', section: 'invoiceList' },
    { label: 'Quotations', icon: 'reader-outline', section: 'quotationList' },
    { label: 'Pending Orders', icon: 'file-tray-full-outline', section: 'pending' },
    { label: 'Invoice Creation', icon: 'receipt-outline', section: 'invoiceCreation' },
    { label: 'Print / Download', icon: 'download-outline', section: 'print' },
    { label: 'Sales', icon: 'bag-check-outline', section: 'sales' },
    { label: 'Add Inventory', icon: 'cube-outline', section: 'inventoryAdd' },
    { label: 'Stock', icon: 'file-tray-full-outline', section: 'inventoryStock' },
    { label: 'Drafts', icon: 'document-text-outline', section: 'drafts' },
    { label: 'User Permissions', icon: 'bag-check-outline', section: 'salesAccess' },
    { label: 'PeacePrints Website', icon: 'globe-outline', section: 'dashboard', href: 'https://thepeaceprints.vercel.app/' }
  ];

  get visibleItems(): SidebarItem[] {
    return this.isSuperAdmin ? this.items : this.items.filter((item) => !item.href && this.salesSections.includes(item.section));
  }

  constructor() {
    addIcons({
      analyticsOutline,
      bagCheckOutline,
      barcodeOutline,
      chevronBackOutline,
      chevronForwardOutline,
      documentTextOutline,
      downloadOutline,
      fileTrayFullOutline,
      cubeOutline,
      readerOutline,
      receiptOutline,
      globeOutline
    });
  }

  toggleCollapsed(): void {
    this.collapsedChange.emit(!this.collapsed);
  }

  selectSection(section: WorkspaceSection): void {
    this.activeSectionChange.emit(section);
  }

}


