import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import type { InvoiceComponent } from '../invoice.component';


@Component({
  selector: 'app-drafts-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  templateUrl: './drafts-page.component.html'
})
export class DraftsPageComponent {
  @Input({ required: true }) workspace!: InvoiceComponent;
}
