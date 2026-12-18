import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import type { InvoiceComponent } from '../invoice.component';


@Component({
  selector: 'app-quotation-list-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  templateUrl: './quotation-list-page.component.html'
})
export class QuotationListPageComponent {
  @Input({ required: true }) workspace!: InvoiceComponent;
}
