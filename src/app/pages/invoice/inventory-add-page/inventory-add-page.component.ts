import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import type { InvoiceComponent } from '../invoice.component';


@Component({
  selector: 'app-inventory-add-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  templateUrl: './inventory-add-page.component.html'
})
export class InventoryAddPageComponent {
  @Input({ required: true }) workspace!: InvoiceComponent;
}
