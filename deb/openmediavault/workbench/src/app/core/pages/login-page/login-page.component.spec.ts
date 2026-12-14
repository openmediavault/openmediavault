import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastrModule } from '@openng/ngx-toastr';
import { of, throwError } from 'rxjs';

import { LoginPageComponent } from '~/app/core/pages/login-page/login-page.component';
import { PagesModule } from '~/app/core/pages/pages.module';
import { AuthService } from '~/app/shared/services/auth.service';
import { TestingModule } from '~/app/testing.module';

describe('LoginPageComponent', () => {
  let component: LoginPageComponent;
  let fixture: ComponentFixture<LoginPageComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [PagesModule, TestingModule, ToastrModule.forRoot()]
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

  describe('login methods', () => {
    let authService: AuthService;

    const createComponent = () => {
      fixture = TestBed.createComponent(LoginPageComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
    };

    const texts = () => component.config.buttons.map((button) => button.text);

    beforeEach(() => {
      authService = TestBed.inject(AuthService);
    });

    it('should add a button for each login method', () => {
      jest.spyOn(authService, 'getLoginMethods').mockReturnValue(
        of([
          { text: 'Foo', url: '/foo.php' },
          { text: 'Bar', url: '/bar.php' }
        ])
      );
      createComponent();
      expect(component.ready).toBe(true);
      expect(texts()).toEqual(expect.arrayContaining(['Foo', 'Bar']));
      expect(fixture.nativeElement.textContent).toContain('Foo');
    });

    it('should only show the login form if there are no login methods', () => {
      jest.spyOn(authService, 'getLoginMethods').mockReturnValue(of([]));
      createComponent();
      expect(component.ready).toBe(true);
      expect(component.config.buttons.length).toBe(1);
    });

    it('should show the login form if the login methods can not be loaded', () => {
      const err = { preventDefault: jest.fn() };
      jest.spyOn(authService, 'getLoginMethods').mockReturnValue(throwError(() => err));
      createComponent();
      expect(component.ready).toBe(true);
      expect(component.config.buttons.length).toBe(1);
      expect(err.preventDefault).toHaveBeenCalled();
    });

    describe('onLoginMethod', () => {
      let redirect: jest.SpyInstance;

      beforeEach(() => {
        jest.spyOn(authService, 'getLoginMethods').mockReturnValue(of([]));
        createComponent();
        redirect = jest.spyOn(component as any, 'redirect').mockImplementation(() => {});
      });

      it('should send the browser to the URL', () => {
        component.onLoginMethod('/foo.php?a=1');
        expect(redirect).toHaveBeenCalledWith(`${window.location.origin}/foo.php?a=1`);
      });

      it.each([
        'https://evil.example.com/',
        '//evil.example.com/',
        '/\\evil.example.com/',
        'javascript:alert(1)',
        'foo.php',
        undefined
      ])('should not follow the URL %s', (url) => {
        component.onLoginMethod(url);
        expect(redirect).not.toHaveBeenCalled();
      });
    });
  });
});
