import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import type { InvoiceComponent } from '../invoice.component';
import { UserPermissionsComponent } from '../user-permissions/user-permissions.component';

@Component({
  selector: 'app-user-access-page',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, UserPermissionsComponent],
  templateUrl: './user-access-page.component.html'
})
export class UserAccessPageComponent {
  @Input({ required: true }) workspace!: InvoiceComponent;
}
