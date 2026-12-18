import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { WorkspaceSection } from '../../../layout/sidebar/sidebar.component';

export interface UserPermissionOption {
  section: WorkspaceSection;
  label: string;
}

@Component({
  selector: 'app-user-permissions',
  standalone: true,
  imports: [CommonModule, IonicModule],
  templateUrl: './user-permissions.component.html',
  styleUrl: './user-permissions.component.scss'
})
export class UserPermissionsComponent {
  @Input({ required: true }) options: UserPermissionOption[] = [];
  @Input() permissions: WorkspaceSection[] = [];
  @Output() readonly permissionChange = new EventEmitter<{ section: WorkspaceSection; enabled: boolean }>();

  isEnabled(section: WorkspaceSection): boolean {
    return this.permissions.includes(section);
  }

  updatePermission(section: WorkspaceSection, enabled: boolean): void {
    this.permissionChange.emit({ section, enabled });
  }
}
