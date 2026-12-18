import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import type { InvoiceComponent } from '../invoice.component';


@Component({
  selector: 'app-invoice-list-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  templateUrl: './invoice-list-page.component.html'
})
export class InvoiceListPageComponent {
  @Input({ required: true }) workspace!: InvoiceComponent;
}
