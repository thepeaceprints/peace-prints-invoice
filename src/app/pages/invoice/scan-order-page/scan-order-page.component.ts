import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import type { InvoiceComponent } from '../invoice.component';


@Component({
  selector: 'app-scan-order-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  templateUrl: './scan-order-page.component.html'
})
export class ScanOrderPageComponent {
  @Input({ required: true }) workspace!: InvoiceComponent;
}
