import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import type { InvoiceComponent } from '../invoice.component';


@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  templateUrl: './dashboard-page.component.html'
})
export class DashboardPageComponent {
  @Input({ required: true }) workspace!: InvoiceComponent;
}
