import { CommonModule } from '@angular/common';
import { Component, OnDestroy, signal } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { Capacitor } from '@capacitor/core';
import { Camera } from '@capacitor/camera';
import { Geolocation } from '@capacitor/geolocation';
import { Filesystem } from '@capacitor/filesystem';
import { LocalNotifications } from '@capacitor/local-notifications';
import { FooterComponent } from './layout/footer/footer.component';
import { HeaderComponent } from './layout/header/header.component';
import { MainComponent } from './layout/main/main.component';
import { LoginComponent } from './login/login.component';
import { InvoiceComponent } from './pages/invoice/invoice.component';
import { WorkspaceRole } from './layout/sidebar/sidebar.component';
import { WorkspaceSection } from './layout/sidebar/sidebar.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, IonicModule, LoginComponent, HeaderComponent, MainComponent, FooterComponent, InvoiceComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent implements OnDestroy {
  readonly isLoggedIn = signal(false);
  readonly userRole = signal<WorkspaceRole>('admin');
  readonly isSuperAdmin = signal(false);
  readonly activeUserId = signal<string | null>(null);
  readonly invoiceGenerated = signal(false);
  readonly activeSection = signal<WorkspaceSection>('dashboard');
  private readonly loginKey = 'peacePrintsIsLoggedIn';
  private readonly roleKey = 'peacePrintsUserRole';
  private readonly superAdminKey = 'peacePrintsIsSuperAdmin';
  private readonly activeUserKey = 'peacePrintsActiveUser';
  private readonly previewKey = 'peacePrintsInvoiceGenerated';
  private readonly mobilePermissionsKey = 'peacePrintsMobilePermissionsRequested';
  private removeViewportListeners?: () => void;

  constructor() {
    this.isLoggedIn.set(localStorage.getItem(this.loginKey) === 'true');
    const savedRole = localStorage.getItem(this.roleKey) as WorkspaceRole | null;
    this.userRole.set(savedRole && ['admin', 'sales', 'manager', 'accounts', 'inventory'].includes(savedRole) ? savedRole : 'admin');
    this.isSuperAdmin.set(localStorage.getItem(this.superAdminKey) === 'true');
    this.activeUserId.set(localStorage.getItem(this.activeUserKey));
    this.invoiceGenerated.set(localStorage.getItem(this.previewKey) === 'true');
    this.setupKeyboardViewport();
    void this.requestMobilePermissions();
  }

  ngOnDestroy(): void {
    this.removeViewportListeners?.();
  }

  onLoginSuccess(session: { role: WorkspaceRole; superAdmin: boolean; userId: string }): void {
    this.isLoggedIn.set(true);
    this.userRole.set(session.role);
    this.isSuperAdmin.set(session.superAdmin);
    this.activeUserId.set(session.userId);
    localStorage.setItem(this.loginKey, 'true');
    localStorage.setItem(this.roleKey, session.role);
    localStorage.setItem(this.superAdminKey, String(session.superAdmin));
    localStorage.setItem(this.activeUserKey, session.userId);
  }

  private async requestMobilePermissions(): Promise<void> {
    if (!Capacitor.isNativePlatform() || localStorage.getItem(this.mobilePermissionsKey) === 'true') {
      return;
    }

    // Each OS prompt is independent; continue if the user declines one permission.
    for (const request of [
      () => Camera.requestPermissions(),
      () => Geolocation.requestPermissions(),
      () => Filesystem.requestPermissions(),
      () => LocalNotifications.requestPermissions()
    ]) {
      try {
        await request();
      } catch {
        // Some platforms do not expose a runtime prompt for every permission.
      }
    }

    localStorage.setItem(this.mobilePermissionsKey, 'true');
  }

  onInvoicePreviewChange(generated: boolean): void {
    this.invoiceGenerated.set(generated);
    localStorage.setItem(this.previewKey, String(generated));
  }

  logout(): void {
    this.invoiceGenerated.set(false);
    this.isLoggedIn.set(false);
    this.isSuperAdmin.set(false);
    this.activeUserId.set(null);
    localStorage.removeItem(this.loginKey);
    localStorage.removeItem(this.roleKey);
    localStorage.removeItem(this.superAdminKey);
    localStorage.removeItem(this.activeUserKey);
    localStorage.removeItem(this.previewKey);
  }

  private setupKeyboardViewport(): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const viewport = window.visualViewport;
    const root = document.documentElement;
    let scrollTimer: number | undefined;

    const getFocusedField = (): HTMLElement | null => {
      const activeElement = document.activeElement;

      if (!(activeElement instanceof HTMLElement)) {
        return null;
      }

      const field = activeElement.closest('ion-input, ion-textarea, ion-select, input, textarea, select');

      if (!(field instanceof HTMLElement)) {
        return null;
      }

      return field;
    };

    const keepFocusedInputVisible = (): void => {
      const field = getFocusedField();

      if (!field) {
        return;
      }

      window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => {
        field.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
      }, 80);
    };

    const updateViewportVars = (): void => {
      const visibleHeight = Math.round(viewport?.height ?? window.innerHeight);
      const keyboardOffset = Math.max(0, Math.round(window.innerHeight - visibleHeight - (viewport?.offsetTop ?? 0)));
      const keyboardOpen = !!getFocusedField() && (keyboardOffset > 80 || visibleHeight < Math.round(window.screen.height * 0.72));

      root.style.setProperty('--app-visible-height', `${visibleHeight}px`);
      root.style.setProperty('--app-keyboard-offset', `${keyboardOffset}px`);
      document.body.classList.toggle('keyboard-open', keyboardOpen);

      if (keyboardOpen) {
        keepFocusedInputVisible();
      }
    };

    const clearKeyboardState = (): void => {
      window.setTimeout(updateViewportVars, 120);
    };

    updateViewportVars();
    window.addEventListener('resize', updateViewportVars, { passive: true });
    window.addEventListener('orientationchange', updateViewportVars, { passive: true });
    window.addEventListener('focusin', updateViewportVars);
    window.addEventListener('focusout', clearKeyboardState);
    viewport?.addEventListener('resize', updateViewportVars, { passive: true });
    viewport?.addEventListener('scroll', updateViewportVars, { passive: true });

    this.removeViewportListeners = () => {
      window.clearTimeout(scrollTimer);
      window.removeEventListener('resize', updateViewportVars);
      window.removeEventListener('orientationchange', updateViewportVars);
      window.removeEventListener('focusin', keepFocusedInputVisible);
      window.removeEventListener('focusout', clearKeyboardState);
      viewport?.removeEventListener('resize', updateViewportVars);
      viewport?.removeEventListener('scroll', updateViewportVars);
    };
  }
}
