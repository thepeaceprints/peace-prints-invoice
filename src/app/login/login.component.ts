import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Output, inject, signal } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { eyeOffOutline, eyeOutline, lockClosedOutline, logInOutline, mailOutline, personOutline, shirtOutline } from 'ionicons/icons';
import { WorkspaceRole } from '../layout/sidebar/sidebar.component';

type LoginForm = FormGroup<{
  role: FormControl<string>;
  userId: FormControl<string>;
  password: FormControl<string>;
}>;

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, IonicModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent {
  @Output() readonly loginSuccess = new EventEmitter<{ role: WorkspaceRole; superAdmin: boolean; userId: string }>();

  private readonly fb = inject(FormBuilder);
  private readonly validUserIds = ['thepeaceprints@gmail.com', 'thepeaceprints', 'peaceprints'];
  private readonly validPassword = '@PunithGowda!2325';
  private readonly salesCredentialsKey = 'peacePrintsSalesCredentials';

  readonly logoPath = 'assets/peaceprintslogo.png';
  readonly roles = ['Admin', 'Sales', 'Manager', 'Accounts', 'Inventory'];
  readonly loginError = signal('');
  readonly showPassword = signal(false);

  readonly loginForm: LoginForm = this.fb.nonNullable.group({
    role: ['admin', Validators.required],
    userId: ['', Validators.required],
    password: ['', Validators.required]
  });

  constructor() {
    addIcons({ eyeOffOutline, eyeOutline, lockClosedOutline, logInOutline, mailOutline, personOutline, shirtOutline });
  }

  login(): void {
    this.loginForm.markAllAsTouched();
    this.loginError.set('');

    if (this.loginForm.invalid) {
      this.loginError.set("Enter your PeacePrint's ID and password.");
      return;
    }

    const credentials = this.loginForm.getRawValue();
    const normalizedId = credentials.userId.trim().toLowerCase();

    const role = credentials.role as WorkspaceRole;
    const isSuperAdmin = role === 'admin' && this.validUserIds.includes(normalizedId) && credentials.password === this.validPassword;
    const isValid = role === 'admin'
      ? isSuperAdmin || this.isManagedLoginValid(normalizedId, credentials.password, 'admin')
      : this.isManagedLoginValid(normalizedId, credentials.password, role);

    if (isValid) {
      this.loginForm.reset({ role: 'admin', userId: '', password: '' });
      this.loginSuccess.emit({ role, superAdmin: isSuperAdmin, userId: normalizedId });
      return;
    }

    this.loginError.set("Invalid PeacePrint's ID or password.");
  }

  togglePasswordVisibility(): void {
    this.showPassword.update((visible) => !visible);
  }

  private isManagedLoginValid(userId: string, password: string, role: WorkspaceRole): boolean {
    try {
      const users = localStorage.getItem('peacePrintsSalesUsers');
      if (users) {
        const savedUsers = JSON.parse(users) as { userId?: string; password?: string; role?: WorkspaceRole }[];
        return savedUsers.some((credentials) => userId === credentials.userId?.trim().toLowerCase() && password === credentials.password && (credentials.role ?? 'sales') === role);
      }
      if (role !== 'sales') return false;
      const saved = localStorage.getItem(this.salesCredentialsKey);
      if (saved) {
        const credentials = JSON.parse(saved) as { userId?: string; password?: string };
        return userId === credentials.userId?.trim().toLowerCase() && password === credentials.password;
      }
    } catch {
      return false;
    }

    return this.validUserIds.includes(userId) && password === this.validPassword;
  }
}
