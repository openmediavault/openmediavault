import { HttpRequest, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';

import { AuthSessionService } from '~/app/shared/services/auth-session.service';
import { HttpSessionInterceptorService } from '~/app/shared/services/http-session-interceptor.service';

describe('HttpSessionInterceptorService', () => {
  let httpSessionInterceptorService: HttpSessionInterceptorService;
  let authSessionService: AuthSessionService;
  let nextHandler: any;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [HttpSessionInterceptorService, AuthSessionService]
    });

    httpSessionInterceptorService = TestBed.inject(HttpSessionInterceptorService);
    authSessionService = TestBed.inject(AuthSessionService);

    nextHandler = {
      handle: vi.fn()
    };
  });

  it('should create', () => {
    expect(httpSessionInterceptorService).toBeTruthy();
  });

  describe('Session.login', () => {
    it('should set session when status is authenticated', async () => {
      const request = new HttpRequest('POST', 'rpc.php', {
        service: 'Session',
        method: 'login',
        params: { username: 'admin', password: 'secret' }
      });

      const response = new HttpResponse({
        body: {
          response: {
            status: 'authenticated',
            username: 'admin',
            permissions: { role: ['admin'] },
            sessionid: 'abc123'
          }
        }
      });

      nextHandler.handle.mockReturnValue(of(response));

      const setSpy = vi.spyOn(authSessionService, 'set');

      await firstValueFrom(httpSessionInterceptorService.intercept(request, nextHandler));
      expect(setSpy).toHaveBeenCalledWith('admin', { role: ['admin'] });
    });

    it('should NOT set session when status is challengeRequired', async () => {
      const request = new HttpRequest('POST', 'rpc.php', {
        service: 'Session',
        method: 'login',
        params: { username: 'admin', password: 'secret' }
      });

      const response = new HttpResponse({
        body: {
          response: {
            status: 'challengeRequired',
            username: 'admin',
            challenge: { kind: 'totp', redirecturl: '/2fa-totp' }
          }
        }
      });

      nextHandler.handle.mockReturnValue(of(response));

      const setSpy = vi.spyOn(authSessionService, 'set');

      await firstValueFrom(httpSessionInterceptorService.intercept(request, nextHandler));
      expect(setSpy).not.toHaveBeenCalled();
    });

    it('should NOT set session when username is missing', async () => {
      const request = new HttpRequest('POST', 'rpc.php', {
        service: 'Session',
        method: 'login'
      });

      const response = new HttpResponse({
        body: {
          response: {
            status: 'authenticated',
            permissions: { role: ['admin'] }
          }
        }
      });

      nextHandler.handle.mockReturnValue(of(response));

      const setSpy = vi.spyOn(authSessionService, 'set');

      await firstValueFrom(httpSessionInterceptorService.intercept(request, nextHandler));
      expect(setSpy).not.toHaveBeenCalled();
    });

    it('should NOT set session when permissions are missing', async () => {
      const request = new HttpRequest('POST', 'rpc.php', {
        service: 'Session',
        method: 'login'
      });

      const response = new HttpResponse({
        body: {
          response: {
            status: 'authenticated',
            username: 'admin'
          }
        }
      });

      nextHandler.handle.mockReturnValue(of(response));

      const setSpy = vi.spyOn(authSessionService, 'set');

      await firstValueFrom(httpSessionInterceptorService.intercept(request, nextHandler));
      expect(setSpy).not.toHaveBeenCalled();
    });
  });

  describe('Session.verify', () => {
    it('should set session on successful verify', async () => {
      const request = new HttpRequest('POST', 'rpc.php', {
        service: 'Session',
        method: 'verify',
        params: { code: '123456' }
      });

      const response = new HttpResponse({
        body: {
          response: {
            status: 'authenticated',
            username: 'admin',
            permissions: { role: ['admin'] },
            sessionid: 'abc123'
          }
        }
      });

      nextHandler.handle.mockReturnValue(of(response));

      const setSpy = vi.spyOn(authSessionService, 'set');

      await firstValueFrom(httpSessionInterceptorService.intercept(request, nextHandler));
      expect(setSpy).toHaveBeenCalledWith('admin', { role: ['admin'] });
    });

    it('should NOT set session when username is missing', async () => {
      const request = new HttpRequest('POST', 'rpc.php', {
        service: 'Session',
        method: 'verify'
      });

      const response = new HttpResponse({
        body: {
          response: {
            status: 'authenticated',
            permissions: { role: ['admin'] }
          }
        }
      });

      nextHandler.handle.mockReturnValue(of(response));

      const setSpy = vi.spyOn(authSessionService, 'set');

      await firstValueFrom(httpSessionInterceptorService.intercept(request, nextHandler));
      expect(setSpy).not.toHaveBeenCalled();
    });

    it('should NOT set session when permissions are missing', async () => {
      const request = new HttpRequest('POST', 'rpc.php', {
        service: 'Session',
        method: 'verify'
      });

      const response = new HttpResponse({
        body: {
          response: {
            status: 'authenticated',
            username: 'admin'
          }
        }
      });

      nextHandler.handle.mockReturnValue(of(response));

      const setSpy = vi.spyOn(authSessionService, 'set');

      await firstValueFrom(httpSessionInterceptorService.intercept(request, nextHandler));
      expect(setSpy).not.toHaveBeenCalled();
    });
  });

  describe('Session.logout', () => {
    it('should revoke session on logout', async () => {
      const request = new HttpRequest('POST', 'rpc.php', {
        service: 'Session',
        method: 'logout'
      });

      const response = new HttpResponse({
        body: {
          response: null
        }
      });

      nextHandler.handle.mockReturnValue(of(response));

      const revokeSpy = vi.spyOn(authSessionService, 'revoke');
      const setSpy = vi.spyOn(authSessionService, 'set');

      await firstValueFrom(httpSessionInterceptorService.intercept(request, nextHandler));
      expect(revokeSpy).toHaveBeenCalled();
      expect(setSpy).not.toHaveBeenCalled();
    });

    it('should revoke session even if response is empty', async () => {
      const request = new HttpRequest('POST', 'rpc.php', {
        service: 'Session',
        method: 'logout'
      });

      const response = new HttpResponse({
        body: {}
      });

      nextHandler.handle.mockReturnValue(of(response));

      const revokeSpy = vi.spyOn(authSessionService, 'revoke');

      await firstValueFrom(httpSessionInterceptorService.intercept(request, nextHandler));
      expect(revokeSpy).toHaveBeenCalled();
    });
  });

  describe('Other requests', () => {
    it('should ignore non-RPC requests', async () => {
      const request = new HttpRequest('GET', '/api/data');
      const response = new HttpResponse({ body: { data: [] } });

      nextHandler.handle.mockReturnValue(of(response));

      const setSpy = vi.spyOn(authSessionService, 'set');
      const revokeSpy = vi.spyOn(authSessionService, 'revoke');

      await firstValueFrom(httpSessionInterceptorService.intercept(request, nextHandler));
      expect(setSpy).not.toHaveBeenCalled();
      expect(revokeSpy).not.toHaveBeenCalled();
    });

    it('should handle rpc.php with query parameters', async () => {
      const request = new HttpRequest('POST', 'rpc.php?foo=bar', {
        service: 'Session',
        method: 'logout'
      });

      const response = new HttpResponse({ body: { response: null } });

      nextHandler.handle.mockReturnValue(of(response));

      const revokeSpy = vi.spyOn(authSessionService, 'revoke');

      await firstValueFrom(httpSessionInterceptorService.intercept(request, nextHandler));
      expect(revokeSpy).toHaveBeenCalled();
    });

    it('should ignore requests with non-string service or method', async () => {
      const request = new HttpRequest('POST', 'rpc.php', {
        service: 123,
        method: null
      });

      const response = new HttpResponse({ body: { response: null } });

      nextHandler.handle.mockReturnValue(of(response));

      const setSpy = vi.spyOn(authSessionService, 'set');
      const revokeSpy = vi.spyOn(authSessionService, 'revoke');

      await firstValueFrom(httpSessionInterceptorService.intercept(request, nextHandler));
      expect(setSpy).not.toHaveBeenCalled();
      expect(revokeSpy).not.toHaveBeenCalled();
    });

    it('should ignore non-Session service RPCs', async () => {
      const request = new HttpRequest('POST', 'rpc.php', {
        service: 'User',
        method: 'getList'
      });

      const response = new HttpResponse({
        body: {
          response: { data: [] }
        }
      });

      nextHandler.handle.mockReturnValue(of(response));

      const setSpy = vi.spyOn(authSessionService, 'set');
      const revokeSpy = vi.spyOn(authSessionService, 'revoke');

      await firstValueFrom(httpSessionInterceptorService.intercept(request, nextHandler));
      expect(setSpy).not.toHaveBeenCalled();
      expect(revokeSpy).not.toHaveBeenCalled();
    });

    it('should ignore other Session methods', async () => {
      const request = new HttpRequest('POST', 'rpc.php', {
        service: 'Session',
        method: 'getInfo'
      });

      const response = new HttpResponse({
        body: {
          response: { authenticated: true }
        }
      });

      nextHandler.handle.mockReturnValue(of(response));

      const setSpy = vi.spyOn(authSessionService, 'set');
      const revokeSpy = vi.spyOn(authSessionService, 'revoke');

      await firstValueFrom(httpSessionInterceptorService.intercept(request, nextHandler));
      expect(setSpy).not.toHaveBeenCalled();
      expect(revokeSpy).not.toHaveBeenCalled();
    });
  });
});
