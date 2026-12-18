import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { WorkspaceSection } from '../sidebar/sidebar.component';
import { addIcons } from 'ionicons';
import { logOutOutline } from 'ionicons/icons';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, IonicModule],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss'
})
export class HeaderComponent {
  @Input() generated = false;
  @Input() activeSection: WorkspaceSection = 'dashboard';
  @Output() readonly logout = new EventEmitter<void>();

  get sectionName(): string {
    const names: Record<WorkspaceSection, string> = {
      dashboard: 'Dashboard',
      newOrder: 'New Order',
      quotation: 'Create Quotation',
      pending: 'Pending Orders',
      invoiceList: 'Invoice',
      quotationList: 'Quotations',
      invoiceCreation: 'Create Invoice',
      print: 'Invoice',
      sales: 'Sales',
      scanOrder: 'Scan Order',
      inventoryAdd: 'Add Inventory',
      inventoryStock: 'Inventory',
      drafts: 'Drafts',
      salesAccess: 'User Permissions'
    };
    return names[this.activeSection];
  }

  constructor() {
    addIcons({ logOutOutline });
  }
}
