import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastrModule } from '@openng/ngx-toastr';
import { of } from 'rxjs';
import type { MockInstance } from 'vitest';

import { FormPageComponent } from '~/app/core/components/intuition/form-page/form-page.component';
import { IntuitionModule } from '~/app/core/components/intuition/intuition.module';
import { RpcService } from '~/app/shared/services/rpc.service';
import { TestingModule } from '~/app/testing.module';

describe('FormPageComponent', () => {
  let component: FormPageComponent;
  let fixture: ComponentFixture<FormPageComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [IntuitionModule, TestingModule, ToastrModule.forRoot()]
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FormPageComponent);
    component = fixture.componentInstance;
    component.config = {
      fields: []
    };
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should not evaluate route query parameters as templates', () => {
    const payload = '{{range.constructor("return 1")()}}';
    const queryFixture = TestBed.createComponent(FormPageComponent);
    const queryComponent = queryFixture.componentInstance;
    queryComponent.pageContextService.set({ _routeQueryParams: { username: payload } });
    queryComponent.config = {
      fields: [{ type: 'textInput', name: 'username' }]
    };
    queryFixture.detectChanges();
    expect(queryComponent.config.fields[0].value).toBe(payload);
    expect(queryComponent.form.formGroup.get('username')?.value).toBe(payload);
  });

  it('should still evaluate templates of fields not set via query parameters', () => {
    const queryFixture = TestBed.createComponent(FormPageComponent);
    const queryComponent = queryFixture.componentInstance;
    queryComponent.pageContextService.set({ _routeQueryParams: { foo: '{{ 1 + 1 }}' } });
    queryComponent.config = {
      fields: [
        { type: 'textInput', name: 'foo' },
        { type: 'textInput', name: 'bar', value: '{{ 1 + 1 }}' }
      ]
    };
    queryFixture.detectChanges();
    expect(queryComponent.form.formGroup.get('foo')?.value).toBe('{{ 1 + 1 }}');
    expect(queryComponent.form.formGroup.get('bar')?.value).toBe('2');
  });

  it('should format the POST request properties on submit using the form values', () => {
    const request = vi.spyOn(TestBed.inject(RpcService), 'request').mockReturnValue(of({}));
    component.config.request = {
      service: 'Foo',
      post: { method: 'set{{ name }}', params: { copy: '{{ foo }}' } }
    };
    component.pageContextService.set({ name: 'A' });
    vi.spyOn(component, 'getFormValues').mockReturnValue({ foo: 'bar' });
    component.onButtonClick({ template: 'submit' });
    // The method uses the page context, the parameters the form values.
    expect(request).toHaveBeenCalledWith('Foo', 'setA', { foo: 'bar', copy: 'bar' });
    // The tokens must be kept in the configuration.
    expect(component.config.request.post.params).toEqual({ copy: '{{ foo }}' });
  });

  describe('returnUrl', () => {
    let navigateByUrl: MockInstance;

    beforeEach(() => {
      navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      component.config.buttons = [{ template: 'cancel', execute: { type: 'url', url: '/foo' } }];
    });

    const setReturnUrl = (returnUrl: string) => {
      (TestBed.inject(ActivatedRoute).snapshot as any).queryParams = { returnUrl };
    };

    it('should navigate to the return URL', () => {
      setReturnUrl('/bar');
      component.onButtonClick(component.config.buttons[0]);
      expect(navigateByUrl).toHaveBeenCalledWith('/bar');
    });

    it.each(['/download?service=A&method=b', 'download?service=A&method=b', '/download'])(
      'should ignore the download return URL %s',
      (returnUrl) => {
        setReturnUrl(returnUrl);
        component.onButtonClick(component.config.buttons[0]);
        expect(navigateByUrl).toHaveBeenCalledTimes(1);
        expect(navigateByUrl).toHaveBeenCalledWith('/foo');
      }
    );

    it.each([
      '/externalRedirect/https%3A%2F%2Fwww.openmediavault.org',
      'externalRedirect/https%3A%2F%2Fwww.openmediavault.org'
    ])('should ignore the external redirect return URL %s', (returnUrl) => {
      setReturnUrl(returnUrl);
      component.onButtonClick(component.config.buttons[0]);
      expect(navigateByUrl).toHaveBeenCalledTimes(1);
      expect(navigateByUrl).toHaveBeenCalledWith('/foo');
    });
  });
});
