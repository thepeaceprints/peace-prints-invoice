import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import type { InvoiceComponent } from '../invoice.component';


@Component({
  selector: 'app-pending-orders-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  templateUrl: './pending-orders-page.component.html'
})
export class PendingOrdersPageComponent {
  @Input({ required: true }) workspace!: InvoiceComponent;
}
