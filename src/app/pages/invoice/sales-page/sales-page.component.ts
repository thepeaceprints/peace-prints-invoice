import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import type { InvoiceComponent } from '../invoice.component';


@Component({
  selector: 'app-sales-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  templateUrl: './sales-page.component.html'
})
export class SalesPageComponent {
  @Input({ required: true }) workspace!: InvoiceComponent;
}
