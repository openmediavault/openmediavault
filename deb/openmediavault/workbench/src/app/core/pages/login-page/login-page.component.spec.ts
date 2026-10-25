import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastrModule } from '@openng/ngx-toastr';
import { of } from 'rxjs';

import { LoginPageComponent } from '~/app/core/pages/login-page/login-page.component';
import { PagesModule } from '~/app/core/pages/pages.module';
import { AuthService } from '~/app/shared/services/auth.service';
import { TestingModule } from '~/app/testing.module';

describe('LoginPageComponent', () => {
  let component: LoginPageComponent;
  let fixture: ComponentFixture<LoginPageComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [BrowserAnimationsModule, PagesModule, TestingModule, ToastrModule.forRoot()]
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(LoginPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('returnUrl', () => {
    let navigate: jest.SpyInstance;
    let navigateByUrl: jest.SpyInstance;

    beforeEach(() => {
      const router = TestBed.inject(Router);
      navigate = jest.spyOn(router, 'navigate').mockResolvedValue(true);
      navigateByUrl = jest.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
      jest
        .spyOn(TestBed.inject(AuthService), 'login')
        .mockReturnValue(of({ status: 'authenticated' } as any));
    });

    const login = (returnUrl: string | string[]) => {
      (TestBed.inject(ActivatedRoute).snapshot as any).queryParams = { returnUrl };
      component.onLogin(undefined, { username: 'admin', password: 'foo' });
    };

    it('should navigate to the return URL', () => {
      login('/storage/disks');
      expect(navigate).not.toHaveBeenCalled();
      expect(navigateByUrl.mock.calls[0][0].toString()).toBe('/storage/disks');
    });

    it.each([
      '/externalRedirect/https%3A%2F%2Fwww.openmediavault.org',
      'externalRedirect/https%3A%2F%2Fwww.openmediavault.org',
      '//externalRedirect/https%3A%2F%2Fwww.openmediavault.org',
      '/download',
      ['/storage/disks', '/storage/disks']
    ])('should ignore the return URL %s', (returnUrl) => {
      login(returnUrl);
      expect(navigateByUrl).not.toHaveBeenCalled();
      expect(navigate).toHaveBeenCalledWith(['/dashboard']);
    });
  });
});
